-- Paid-only PDF access. Retain the RPC shape for installed clients; null limit is unbounded.
create or replace function public.increment_pdf_count(user_id uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $$
declare
  v_count integer;
  v_status text;
  v_expires_at timestamptz;
begin
  if user_id is null or auth.uid() is distinct from user_id then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  select coalesce(pdf_count, 0), subscription_status, subscription_expires_at
    into v_count, v_status, v_expires_at
    from public.users where id = user_id for update;
  if not found then raise exception 'user not found'; end if;

  -- Do not grant a quota to inactive accounts, including zero-use accounts.
  -- Do not mutate subscription dates/status here: payment settlement owns them.
  if not coalesce(v_status = 'active' and v_expires_at > now(), false) then
    return jsonb_build_object('allowed', false, 'count', v_count,
      'limit', null, 'reason', 'activation_required');
  end if;

  -- Statistical counter only. Saturation prevents integer overflow from blocking
  -- an otherwise valid paid account; it never denies another PDF.
  v_count := least(v_count::bigint + 1, 2147483647)::integer;
  update public.users set pdf_count = v_count where id = user_id;
  return jsonb_build_object('allowed', true, 'count', v_count, 'limit', null);
end;
$$;
revoke all on function public.increment_pdf_count(uuid) from public, anon;
grant execute on function public.increment_pdf_count(uuid) to authenticated;

-- Update the remote overlay too, so it cannot restore old bundled quota copy.
-- Keys are retained for installed clients; 'free' in database enums is likewise
-- a legacy inactive state, not a product offering.
update public.ui_strings as s set ka = v.ka, en = v.en, updated_at = now()
from (values
  ('more.freePlan', 'პაკეტი არ არის აქტიური', 'Package is not active'),
  ('more.pdfUsage', 'პაკეტის სტატუსი', 'Package status'),
  ('more.pdfUsed', 'საჭიროა პროფილის აქტივაცია', 'Profile activation required'),
  ('components.subscriptionNotice.title', 'პროფილის აქტივაცია', 'Profile activation'),
  ('components.subscriptionNotice.body', 'აპლიკაციით სარგებლობისთვის გთხოვთ გააქტიუროთ თქვენი პროფილი.', 'Please activate your profile to use the application.'),
  ('components.subscriptionNotice.usage', 'აქტიური პაკეტით მუშაობა შეუზღუდავია.', 'An active package includes unlimited use.'),
  ('components.pdfLockedBanner.label', 'საჭიროა პროფილის აქტივაცია', 'Profile activation required'),
  ('success.actions.sharePdfLocked', 'საჭიროა პროფილის აქტივაცია', 'Profile activation required'),
  ('inspections.shareButtonLocked', 'პროფილის აქტივაცია', 'Profile activation')
) as v(key, ka, en) where s.key = v.key;
