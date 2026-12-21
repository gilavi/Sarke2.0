-- Run after migration inside BEGIN/ROLLBACK. No real-user mutations.
do $$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); p uuid:=gen_random_uuid();
  p2 uuid:=gen_random_uuid(); i uuid:=gen_random_uuid(); t uuid; a uuid; q uuid;
  token text:='erasure-fixture-'||gen_random_uuid();
begin
  insert into auth.users(id,email) values(u,'erasure-a@example.invalid'),(v,'erasure-b@example.invalid');
  insert into public.users(id,email,first_name,last_name) values
    (u,'erasure-a@example.invalid','Erase','A'),(v,'erasure-b@example.invalid','Keep','B') on conflict do nothing;
  insert into public.projects(id,user_id,name) values(p,u,'Erase fixture'),(p2,v,'Keep fixture');
  select id into t from public.templates where is_system limit 1;
  insert into public.inspections(id,project_id,user_id,template_id) values(i,p,u,t);
  select id into q from public.questions where template_id=t limit 1;
  if q is not null then
    insert into public.answers(inspection_id,question_id) values(i,q) returning id into a;
    insert into public.answer_photos(answer_id,storage_path) values(a,'fixture-photo');
  end if;
  update public.inspections set status='completed',completed_at=now() where id=i;
  insert into public.remote_signing_requests(token,inspection_id,expert_user_id,signer_name,signer_phone,signer_role)
    values(token,i,u,'Fixture','000','expert');
  insert into public.risk_assessments(project_id,user_id,doc_type) values(p2,u,'risk_assessment');
  insert into public.activation_orders(user_id) values(u);
  insert into public.payment_records(user_id,bog_order_id,amount,currency,status) values(u,'erase-fixture-'||u,24.99,'GEL','success');
  insert into public.checkout_handoffs(code_hash,user_id) values('erase-fixture-'||u,u);
  -- Synthetic metadata only; all rolled back. Never delete existing Storage rows.
  insert into storage.objects(bucket_id,name,owner,owner_id) values
    ('pdfs','erasure-fixture/'||u||'.pdf',u,u::text),
    ('pdfs','erasure-fixture/'||v||'.pdf',v,v::text),
    ('remote-signatures',token||'/fixture.png',null,null),
    ('project-files',p||'/fixture.txt',null,null);
  perform public.prepare_account_deletion(u);
  if (select count(*) from public.account_deletion_files where user_id=u)<>3 then raise exception 'File scope incorrect'; end if;
  if exists(select 1 from public.remote_signing_requests where expert_user_id=u) then raise exception 'Signing token still live'; end if;
  begin
    perform public.finish_account_deletion(u);
    raise exception 'Unremoved files allowed deletion';
  exception when raise_exception then
    if sqlerrm <> 'Storage cleanup incomplete' then raise; end if;
  end;
  perform public.prepare_account_deletion(u);
  if (select count(*) from public.account_deletion_files where user_id=u)<>3 then raise exception 'Retry lost manifest'; end if;
  begin
    perform public.ack_account_deletion_files(u,'pdfs',array['erasure-fixture/'||u||'.pdf']);
    raise exception 'Acknowledged an existing object';
  exception when raise_exception then
    if sqlerrm <> 'Storage removal not confirmed' then raise; end if;
  end;
  begin
    insert into storage.objects(bucket_id,name,owner,owner_id) values('pdfs','erasure-fixture/late.pdf',u,u::text);
    raise exception 'Late upload accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id,name) values('remote-signatures',token||'/late.png');
    raise exception 'Late anonymous signature accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  perform set_config('role','authenticated',true);
  if public.account_is_live() then raise exception 'Deleting account has access'; end if;
  begin
    insert into public.projects(user_id,name) values(u,'Blocked');
    raise exception 'Deleting account can write';
  exception when insufficient_privilege then null; end;
  perform set_config('role','postgres',true);
  if has_function_privilege('authenticated','public.finish_account_deletion(uuid)','execute')
    or has_function_privilege('anon','public.prepare_account_deletion(uuid)','execute') then raise exception 'Public erasure RPC'; end if;
  -- Storage's SQL guard intentionally forbids metadata deletion. Remove only our
  -- rolled-back fixtures via the same transaction-local flag the Storage service uses.
  perform set_config('storage.allow_delete_query','true',true);
  delete from storage.objects where (bucket_id,name) in
    (select bucket_id,object_name from public.account_deletion_files where user_id=u);
  perform public.finish_account_deletion(u);
  perform public.finish_account_deletion(u);
  if exists(select 1 from auth.users where id=u) or exists(select 1 from public.projects where id=p)
    or exists(select 1 from public.inspections where id=i) or exists(select 1 from public.risk_assessments where user_id=u)
    or exists(select 1 from public.payment_records where user_id=u) or exists(select 1 from public.activation_orders where user_id=u)
    or exists(select 1 from public.checkout_handoffs where user_id=u) or exists(select 1 from public.account_deletions where user_id=u)
    or exists(select 1 from public.account_deletion_files where user_id=u) then raise exception 'User data remains'; end if;
  if not exists(select 1 from auth.users where id=v) or not exists(select 1 from public.projects where id=p2)
    or not exists(select 1 from storage.objects where owner_id=v::text) then raise exception 'Other account damaged'; end if;
  perform set_config('role','authenticated',true);
  if public.account_is_live() then raise exception 'Deleted JWT can access app'; end if;
  perform set_config('role','postgres',true);
end $$;
