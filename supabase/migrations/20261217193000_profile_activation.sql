-- One-time mobile handoffs and server-verified, idempotent 30-day purchases.
create table public.checkout_handoffs (
  code_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '2 minutes',
  created_at timestamptz not null default now()
);
alter table public.checkout_handoffs enable row level security;
revoke all on public.checkout_handoffs from anon, authenticated;
create index checkout_handoffs_user_created on public.checkout_handoffs(user_id, created_at);

create table public.activation_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bog_order_id text unique,
  amount_tetri integer not null default 50 check (amount_tetri > 0),
  currency text not null default 'GEL',
  status text not null default 'pending' check (status in ('pending','success','failed','refunded')),
  granted_at timestamptz,
  active_until timestamptz,
  created_at timestamptz not null default now()
);
create index activation_orders_user_created on public.activation_orders(user_id, created_at);
alter table public.activation_orders enable row level security;
revoke all on public.activation_orders from anon, authenticated;
grant select on public.activation_orders to authenticated;
create policy activation_orders_read_own on public.activation_orders for select to authenticated using (auth.uid() = user_id);

create function public.redeem_checkout_handoff(p_hash text) returns uuid
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_user uuid;
begin
  delete from public.checkout_handoffs where code_hash = p_hash and expires_at > now() returning user_id into v_user;
  return v_user;
end;
$$;
revoke all on function public.redeem_checkout_handoff(text) from public, anon, authenticated;
grant execute on function public.redeem_checkout_handoff(text) to service_role;

create function public.settle_activation_order(p_id uuid, p_bog_id text, p_status text, p_amount_tetri integer, p_currency text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare o public.activation_orders%rowtype; v_expiry timestamptz; v_status text;
begin
  select * into o from public.activation_orders where id = p_id for update;
  if not found or o.bog_order_id is distinct from p_bog_id then raise exception 'Unknown order'; end if;
  if p_currency is distinct from o.currency or p_amount_tetri is distinct from o.amount_tetri then raise exception 'Receipt amount mismatch'; end if;
  if p_status not in ('pending','success','failed','refunded') then raise exception 'Invalid status'; end if;
  -- Serialize different purchases by the same user as well as duplicate callbacks.
  select subscription_expires_at, subscription_status into v_expiry, v_status from public.users where id = o.user_id for update;
  if not found then raise exception 'Missing profile'; end if;
  if p_status = 'success' and o.granted_at is null and o.status <> 'refunded' then
    v_expiry := greatest(case when v_status = 'active' then v_expiry else null end, now()) + interval '30 days';
    update public.users set subscription_status = 'active', subscription_expires_at = v_expiry, subscription_cancelled_at = null where id = o.user_id;
    update public.activation_orders set status = 'success', granted_at = now(), active_until = v_expiry where id = p_id;
  elsif p_status = 'refunded' and o.status <> 'refunded' then
    if o.granted_at is not null then
      v_expiry := greatest(now(), v_expiry - interval '30 days');
      update public.users set subscription_expires_at = v_expiry,
        subscription_status = case when v_expiry > now() then 'active' else 'expired' end where id = o.user_id;
    end if;
    update public.activation_orders set status = 'refunded' where id = p_id;
  elsif o.status = 'pending' then
    update public.activation_orders set status = p_status where id = p_id;
  end if;
  insert into public.payment_records(user_id,bog_order_id,amount,currency,status)
    values(o.user_id,p_bog_id,o.amount_tetri / 100.0,o.currency,p_status)
    on conflict(bog_order_id,status) do nothing;
  select * into o from public.activation_orders where id = p_id;
  return jsonb_build_object('status',o.status,'active_until',o.active_until);
end;
$$;
revoke all on function public.settle_activation_order(uuid,text,text,integer,text) from public, anon, authenticated;
grant execute on function public.settle_activation_order(uuid,text,text,integer,text) to service_role;

-- Profile editing must never allow a client to grant itself a paid entitlement.
create function public.protect_subscription_fields() returns trigger
language plpgsql set search_path = public, pg_catalog as $$
begin
  if current_user in ('authenticated','anon') then
    if TG_OP = 'INSERT' then
      if new.subscription_status <> 'free' or new.subscription_expires_at is not null or new.bog_card_token is not null then
        raise exception 'Subscription fields are server-managed' using errcode = '42501';
      end if;
    elsif new.subscription_status is distinct from old.subscription_status
       or new.subscription_expires_at is distinct from old.subscription_expires_at
       or new.bog_card_token is distinct from old.bog_card_token then
      raise exception 'Subscription fields are server-managed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger protect_subscription_fields before insert or update on public.users
for each row execute function public.protect_subscription_fields();
