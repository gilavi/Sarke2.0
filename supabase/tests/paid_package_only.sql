-- Run within BEGIN/ROLLBACK after the migration. No user or payment data persists.
do $$
declare
  u uuid := gen_random_uuid(); other_user uuid := gen_random_uuid(); r jsonb;
  n integer; expiration timestamptz := now() + interval '30 days';
begin
  insert into auth.users(id,email) values(u,'paid-only-transaction-test@example.invalid');
  insert into public.users(id,email,first_name,last_name)
    values(u,'paid-only-transaction-test@example.invalid','Paid','QA') on conflict(id) do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',u,'role','authenticated')::text, true);
  perform set_config('role','authenticated',true);
  r := public.increment_pdf_count(u);
  if (r->>'allowed')::boolean or r->>'reason' <> 'activation_required' or (r->>'count')::integer <> 0 then
    raise exception 'Inactive zero-use account received access';
  end if;
  begin
    perform public.increment_pdf_count(other_user);
    raise exception 'Another account accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role','postgres',true);
  update public.users set subscription_status='active', subscription_expires_at=expiration where id=u;
  -- Both old quota boundaries and a very large statistical count remain unbounded.
  foreach n in array array[29,30,999,1000,1000000,2147483647] loop
    update public.users set pdf_count=n where id=u;
    perform set_config('role','authenticated',true);
    r := public.increment_pdf_count(u);
    if (r->>'allowed')::boolean is distinct from true or r->'limit' <> 'null'::jsonb then
      raise exception 'Active package capped at %', n;
    end if;
    perform set_config('role','postgres',true);
  end loop;
  if (select subscription_expires_at from public.users where id=u) <> expiration then
    raise exception 'Usage modified paid expiry';
  end if;
  update public.users set pdf_count=0, subscription_expires_at=now() where id=u;
  perform set_config('role','authenticated',true);
  r := public.increment_pdf_count(u);
  if (r->>'allowed')::boolean then raise exception 'Expired package allowed at zero usage'; end if;
  perform set_config('role','postgres',true);
  update public.users set subscription_expires_at=null where id=u;
  perform set_config('role','authenticated',true);
  r := public.increment_pdf_count(u);
  if (r->>'allowed')::boolean then raise exception 'Missing expiry allowed'; end if;
  perform set_config('role','postgres',true);
  update public.users set subscription_status='expired',subscription_expires_at=expiration where id=u;
  perform set_config('role','authenticated',true);
  r := public.increment_pdf_count(u);
  if (r->>'allowed')::boolean then raise exception 'Inactive status with future expiry allowed'; end if;
  perform set_config('role','postgres',true);
  perform set_config('request.jwt.claims','{}',true);
  begin
    perform public.increment_pdf_count(u);
    raise exception 'Anonymous request accepted';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('anon','public.increment_pdf_count(uuid)','EXECUTE') then
    raise exception 'Anonymous role has RPC access';
  end if;
  if exists(select 1 from public.ui_strings where key like 'components.subscriptionNotice.%' and (ka like '%უფასო%' or ka like '%შეუძლებელია%')) then
    raise exception 'Stale remote copy';
  end if;
end;
$$;
