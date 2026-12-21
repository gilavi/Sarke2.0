-- Resumable erasure. These two private tables disappear with the Auth user.
create table public.account_deletions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
create table public.account_deletion_files (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket_id text not null,
  object_name text not null,
  primary key (user_id, bucket_id, object_name)
);
alter table public.account_deletions enable row level security;
alter table public.account_deletion_files enable row level security;
revoke all on public.account_deletions, public.account_deletion_files from anon, authenticated;
grant all on public.account_deletions, public.account_deletion_files to service_role;

-- A still-unexpired JWT must not recreate data after deletion or during cleanup.
create function public.account_is_live() returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
  select exists(select 1 from auth.users where id = auth.uid())
    and not exists(select 1 from public.account_deletions where user_id = auth.uid());
$$;
revoke all on function public.account_is_live() from public, anon;
grant execute on function public.account_is_live() to authenticated;
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname='public'
    and tablename not in ('account_deletions','account_deletion_files') loop
    execute format('create policy account_live_guard on public.%I as restrictive for all to authenticated using ((select public.account_is_live())) with check ((select public.account_is_live()))', r.tablename);
  end loop;
end $$;
create policy account_live_guard on storage.objects as restrictive for all to authenticated
  using ((select public.account_is_live())) with check ((select public.account_is_live()));

-- Serialize uploads with erasure, including anonymous remote-signature uploads.
-- Merely checking a policy before uploading would leave an in-flight-write race.
create function public.guard_account_storage_write() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_id uuid; v_request uuid;
begin
  v_id := coalesce(nullif(new.owner_id,'')::uuid,new.owner);
  if new.bucket_id='remote-signatures' then
    select expert_user_id,id into v_id,v_request from public.remote_signing_requests
      where token=split_part(new.name,'/',1);
    if v_request is null then raise exception 'Signing request unavailable' using errcode='42501'; end if;
  end if;
  if v_id is not null then
    perform 1 from auth.users where id=v_id for key share;
    if not found or exists(select 1 from public.account_deletions where user_id=v_id) then
      raise exception 'Account unavailable' using errcode='42501';
    end if;
  end if;
  if v_request is not null then
    perform 1 from public.remote_signing_requests where id=v_request for key share;
    if not found then raise exception 'Signing request unavailable' using errcode='42501'; end if;
  end if;
  return new;
end;
$$;
create trigger account_deletion_storage_guard before insert or update on storage.objects
  for each row execute function public.guard_account_storage_write();

-- Service-role callbacks also cannot add new user data during deletion.
create function public.guard_deleting_account_write() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_id uuid;
begin
  v_id := nullif(to_jsonb(new)->>TG_ARGV[0], '')::uuid;
  if exists(select 1 from public.account_deletions where user_id=v_id)
    and exists(select 1 from auth.users where id=v_id) then
    raise exception 'Account deletion in progress' using errcode='42501';
  end if;
  return new;
end;
$$;
do $$ declare r record; begin
  for r in select c.table_name,c.column_name from information_schema.columns c
    join information_schema.tables t using(table_schema,table_name)
    where c.table_schema='public' and t.table_type='BASE TABLE' and c.data_type='uuid'
    and c.table_name not in ('account_deletions','account_deletion_files')
    and (c.column_name in ('user_id','owner_id','expert_user_id') or (c.table_name='users' and c.column_name='id')) loop
    execute format('create trigger account_deletion_write_guard before insert or update on public.%I for each row execute function public.guard_deleting_account_write(%L)',r.table_name,r.column_name);
  end loop;
end $$;

alter table public.risk_assessments drop constraint risk_assessments_user_id_fkey;
alter table public.risk_assessments add constraint risk_assessments_user_id_fkey
  foreign key(user_id) references auth.users(id) on delete cascade;

-- Snapshot owned rows using actual FK relationships. Do NOT trust URLs supplied
-- by a client: an arbitrary URL must never authorize deleting another user's file.
create function public.prepare_account_deletion(p_user_id uuid) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare r record; added integer; total_added integer; v_ids text[]; v_tokens text[];
begin
  perform 1 from auth.users where id=p_user_id for update;
  if not found then raise exception 'Account not found'; end if;
  insert into public.account_deletions(user_id) values(p_user_id) on conflict do nothing;
  create temporary table if not exists deletion_rows(relid oid, row_key text, row_data jsonb, primary key(relid,row_key)) on commit drop;
  truncate pg_temp.deletion_rows;
  insert into pg_temp.deletion_rows values('auth.users'::regclass,p_user_id::text,jsonb_build_object('id',p_user_id));
  loop
    total_added := 0;
    for r in
      select con.conrelid,con.confrelid,n.nspname,c.relname,a.attname as child_col,b.attname as parent_col
      from pg_constraint con join pg_class c on c.oid=con.conrelid
      join pg_namespace n on n.oid=c.relnamespace
      join pg_attribute a on a.attrelid=con.conrelid and a.attnum=con.conkey[1]
      join pg_attribute b on b.attrelid=con.confrelid and b.attnum=con.confkey[1]
      where con.contype='f' and con.confdeltype='c' and n.nspname='public'
        and array_length(con.conkey,1)=1 and c.relname not in ('account_deletions','account_deletion_files')
    loop
      execute format('insert into pg_temp.deletion_rows select %s,coalesce(to_jsonb(c)->>''id'',to_jsonb(c)->>''code_hash''),to_jsonb(c) from %I.%I c where exists(select 1 from pg_temp.deletion_rows p where p.relid=%s and to_jsonb(c)->%L = p.row_data->%L) on conflict do nothing',r.conrelid,r.nspname,r.relname,r.confrelid,r.child_col,r.parent_col);
      get diagnostics added = row_count;
      total_added := total_added + added;
    end loop;
    exit when total_added=0;
  end loop;
  select array_agg(distinct row_data->>'id') into v_ids from pg_temp.deletion_rows where row_data ? 'id';
  select array_agg(row_data->>'token') into v_tokens from pg_temp.deletion_rows where relid='public.remote_signing_requests'::regclass;
  insert into public.account_deletion_files(user_id,bucket_id,object_name)
    select p_user_id,o.bucket_id,o.name from storage.objects o
    where o.owner_id=p_user_id::text or o.owner=p_user_id
      or (o.owner_id is null and o.owner is null and (
        (o.bucket_id='remote-signatures' and split_part(o.name,'/',1)=any(coalesce(v_tokens,'{}')))
        or exists(select 1 from regexp_matches(o.name,'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}','g') m where lower(m[1])=any(v_ids))
      )) on conflict do nothing;
  -- Stop existing anonymous signing links before Storage removal begins.
  delete from public.remote_signing_requests
    where id in (select (row_data->>'id')::uuid from pg_temp.deletion_rows where relid='public.remote_signing_requests'::regclass);
end;
$$;

create function public.finish_account_deletion(p_user_id uuid) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_email text;
begin
  select email into v_email from auth.users where id=p_user_id for update;
  if not found then return; end if;
  if not exists(select 1 from public.account_deletions where user_id=p_user_id) then raise exception 'Deletion not prepared'; end if;
  if exists(select 1 from storage.objects o where o.owner_id=p_user_id::text or o.owner=p_user_id)
    or exists(select 1 from public.account_deletion_files f join storage.objects o on o.bucket_id=f.bucket_id and o.name=f.object_name where f.user_id=p_user_id) then
    raise exception 'Storage cleanup incomplete';
  end if;
  -- Auth tables without cascading user references need explicit erasure.
  delete from auth.saml_relay_states where for_email=v_email;
  delete from auth.flow_state where user_id=p_user_id or linking_target_id=p_user_id;
  delete from auth.scim_users where user_id=p_user_id;
  delete from auth.refresh_tokens where user_id=p_user_id::text;
  delete from auth.audit_log_entries where payload->>'actor_id'=p_user_id::text
    or payload->'traits'->>'user_id'=p_user_id::text
    or payload->>'actor_username'=v_email or payload->'traits'->>'email'=v_email;
  -- All application rows, identities, sessions, MFA and the temporary manifest
  -- cascade in this same transaction. No deleted-user archive is retained.
  delete from auth.users where id=p_user_id;
end;
$$;

create function public.ack_account_deletion_files(p_user_id uuid,p_bucket text,p_names text[]) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  if exists(select 1 from storage.objects where bucket_id=p_bucket and name=any(p_names)) then
    raise exception 'Storage removal not confirmed';
  end if;
  delete from public.account_deletion_files where user_id=p_user_id and bucket_id=p_bucket and object_name=any(p_names);
end;
$$;
revoke all on function public.prepare_account_deletion(uuid),public.finish_account_deletion(uuid),public.ack_account_deletion_files(uuid,text,text[]) from public,anon,authenticated;
grant execute on function public.prepare_account_deletion(uuid),public.finish_account_deletion(uuid),public.ack_account_deletion_files(uuid,text,text[]) to service_role;
