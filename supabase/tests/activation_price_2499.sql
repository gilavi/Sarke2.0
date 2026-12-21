-- Transactional fixtures only; caller must roll back after this test.
do $$
declare
  u uuid := gen_random_uuid(); o uuid := gen_random_uuid(); old_o uuid := gen_random_uuid();
  expiry timestamptz;
begin
  insert into auth.users(id,email) values(u,'price-qa@example.invalid');
  insert into public.users(id,email,first_name,last_name) values(u,'price-qa@example.invalid','Price','QA') on conflict(id) do nothing;
  insert into public.activation_orders(id,user_id,bog_order_id) values(o,u,'price-qa-new');
  insert into public.activation_orders(id,user_id,bog_order_id,amount_tetri) values(old_o,u,'price-qa-old',50);
  if (select amount_tetri from public.activation_orders where id=o) <> 2499 then raise exception 'Wrong default price'; end if;
  perform public.settle_activation_order(o,'price-qa-new','pending',2499,'GEL');
  if (select subscription_status from public.users where id=u) <> 'free' then raise exception 'Unpaid account activated'; end if;
  begin
    perform public.settle_activation_order(o,'price-qa-new','success',50,'GEL');
    raise exception 'Old price accepted for new order';
  exception when raise_exception then if SQLERRM <> 'Receipt amount mismatch' then raise; end if; end;
  begin
    perform public.settle_activation_order(o,'price-qa-new','success',2499,'USD');
    raise exception 'Wrong currency accepted';
  exception when raise_exception then if SQLERRM <> 'Receipt amount mismatch' then raise; end if; end;
  perform public.settle_activation_order(o,'price-qa-new','success',2499,'GEL');
  select subscription_expires_at into expiry from public.users where id=u;
  if expiry <> now()+interval '30 days' then raise exception 'Wrong duration'; end if;
  perform public.settle_activation_order(o,'price-qa-new','success',2499,'GEL');
  if (select subscription_expires_at from public.users where id=u) <> expiry then raise exception 'Duplicate grant'; end if;
  if (select amount from public.payment_records where bog_order_id='price-qa-new' and status='success') <> 24.99 then raise exception 'History price wrong'; end if;
  perform public.settle_activation_order(old_o,'price-qa-old','success',50,'GEL');
  if (select subscription_expires_at from public.users where id=u) <> expiry+interval '30 days' then raise exception 'Old pending order cannot settle'; end if;
  perform public.settle_activation_order(o,'price-qa-new','refunded',2499,'GEL');
  perform public.settle_activation_order(o,'price-qa-new','refunded',2499,'GEL');
  perform public.settle_activation_order(o,'price-qa-new','success',2499,'GEL');
  if (select subscription_expires_at from public.users where id=u) <> expiry then raise exception 'Refund or replay incorrect'; end if;
end;
$$;
