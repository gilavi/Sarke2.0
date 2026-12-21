-- Run after the migration, within BEGIN ... ROLLBACK. No real payment or user changes persist.
do $$
declare
  u uuid := gen_random_uuid(); o uuid := gen_random_uuid(); o2 uuid := gen_random_uuid();
  expires timestamptz; again timestamptz; result jsonb;
begin
  insert into auth.users(id,email) values(u, 'activation-transaction-test@example.invalid');
  insert into public.users(id,email,first_name,last_name) values(u,'activation-transaction-test@example.invalid','Test','Activation') on conflict(id) do nothing;
  -- Historical price remains valid for orders already created.
  insert into public.activation_orders(id,user_id,bog_order_id,amount_tetri) values(o,u,'transaction-test-a',50),(o2,u,'transaction-test-b',50);
  perform public.settle_activation_order(o,'transaction-test-a','pending',50,'GEL');
  if (select subscription_status from public.users where id=u) <> 'free' then raise exception 'Pending granted access'; end if;
  begin
    perform public.settle_activation_order(o,'transaction-test-a','success',1,'GEL');
    raise exception 'Incorrect amount accepted';
  exception when raise_exception then
    if SQLERRM <> 'Receipt amount mismatch' then raise; end if;
  end;
  perform public.settle_activation_order(o,'transaction-test-a','success',50,'GEL');
  select subscription_expires_at into expires from public.users where id=u;
  if expires <> now() + interval '30 days' then raise exception 'Wrong duration'; end if;
  perform public.settle_activation_order(o,'transaction-test-a','success',50,'GEL');
  perform public.settle_activation_order(o,'transaction-test-a','pending',50,'GEL');
  select subscription_expires_at into again from public.users where id=u;
  if expires <> again then raise exception 'Repeated callback extended plan'; end if;
  perform public.settle_activation_order(o2,'transaction-test-b','success',50,'GEL');
  if (select subscription_expires_at from public.users where id=u) <> expires + interval '30 days' then raise exception 'Renewal truncated access'; end if;
  perform public.settle_activation_order(o,'transaction-test-a','refunded',50,'GEL');
  perform public.settle_activation_order(o,'transaction-test-a','refunded',50,'GEL');
  perform public.settle_activation_order(o,'transaction-test-a','success',50,'GEL');
  if (select subscription_expires_at from public.users where id=u) <> expires then raise exception 'Refund/replay error'; end if;
  insert into public.checkout_handoffs(code_hash,user_id) values('test-one-time',u);
  if public.redeem_checkout_handoff('test-one-time') <> u then raise exception 'Handoff failed'; end if;
  if public.redeem_checkout_handoff('test-one-time') is not null then raise exception 'Handoff reused'; end if;
  insert into public.checkout_handoffs(code_hash,user_id,expires_at) values('test-expired',u,now()-interval '1 second');
  if public.redeem_checkout_handoff('test-expired') is not null then raise exception 'Expired handoff accepted'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  perform set_config('role','authenticated',true);
  update public.users set first_name='Edited' where id=u;
  begin
    update public.users set subscription_expires_at=now()+interval '100 years' where id=u;
    raise exception 'Client can upgrade itself';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.settle_activation_order(o,'transaction-test-a','success',50,'GEL');
    raise exception 'Client can settle payments';
  exception when insufficient_privilege then null;
  end;
  if (select count(*) from public.activation_orders) <> 2 then raise exception 'Order RLS failed'; end if;
  perform set_config('role','postgres',true);
end;
$$;
