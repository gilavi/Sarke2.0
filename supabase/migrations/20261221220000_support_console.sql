-- Staff rights are managed by trusted deployment, never by profile metadata.
create table public.support_staff (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check(role in ('owner','operator')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index support_one_owner on public.support_staff(role) where role='owner';
alter table public.support_staff enable row level security;
revoke all on public.support_staff from public,anon,authenticated;
grant select on public.support_staff to authenticated;
grant all on public.support_staff to service_role;
create policy staff_self on public.support_staff for select to authenticated using(id=auth.uid() and public.account_is_live());
-- Prevent direct public-profile deletion of the owner through the generic users policy.
-- Authenticated, MFA-verified account erasure remains the single deletion entry point.
create policy protect_console_owner_profile on public.users as restrictive for delete to authenticated
 using(not exists(select 1 from public.support_staff s where s.id=users.id and s.role='owner'));

create function public.support_is_staff() returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
 select public.account_is_live() and coalesce(auth.jwt()->>'aal'='aal2',false)
   and exists(select 1 from public.support_staff where id=auth.uid() and active)
   and exists(select 1 from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id');
$$;
revoke all on function public.support_is_staff() from public,anon;
grant execute on function public.support_is_staff() to authenticated;

-- Real lifetime entitlement with a compatibility date for already installed apps.
alter table public.users add column subscription_lifetime boolean not null default false;
create function public.protect_lifetime_entitlement() returns trigger
language plpgsql set search_path = public, pg_catalog as $$
begin
 if current_user in ('authenticated','anon') and
   ((TG_OP='INSERT' and new.subscription_lifetime) or
    (TG_OP='UPDATE' and new.subscription_lifetime is distinct from old.subscription_lifetime)) then
   raise exception 'Entitlement is server managed' using errcode='42501';
 end if;
 if new.subscription_lifetime then
   new.subscription_status:='active';
   new.subscription_expires_at:='9999-12-31T00:00:00Z';
   new.subscription_cancelled_at:=null;
 end if;
 return new;
end $$;
create trigger zz_lifetime_entitlement before insert or update on public.users
for each row execute function public.protect_lifetime_entitlement();

create table public.support_threads (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 customer_label text not null,
 status text not null default 'open' check(status in ('open','resolved')),
 assigned_to uuid references auth.users(id) on delete set null,
 customer_read_seq bigint not null default 0,
 staff_read_seq bigint not null default 0,
 last_seq bigint not null default 0,
 last_sender_kind text,
 last_message_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
create table public.support_files (
 id uuid primary key default gen_random_uuid(),
 thread_id uuid not null references public.support_threads(id) on delete cascade,
 uploaded_by uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 160),
 mime text not null,
 size_bytes integer not null check(size_bytes between 1 and 10485760),
 ready boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.support_messages (
 id uuid primary key,
 seq bigint generated always as identity unique,
 thread_id uuid not null references public.support_threads(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_kind text not null check(sender_kind in ('customer','staff')),
 body text not null default '' check(length(body)<=6000),
 file_id uuid unique references public.support_files(id) on delete set null,
 created_at timestamptz not null default now()
);
create index support_messages_page on public.support_messages(thread_id,seq desc);
create index support_files_thread on public.support_files(thread_id);
create index support_inbox on public.support_threads(last_message_at desc);

create function public.support_can_read(p_thread uuid) returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
 select public.account_is_live() and exists(
   select 1 from public.support_threads t join auth.users u on u.id=t.user_id
   where t.id=p_thread and (t.user_id=auth.uid() or public.support_is_staff())
   and not exists(select 1 from public.account_deletions d where d.user_id=t.user_id));
$$;
revoke all on function public.support_can_read(uuid) from public,anon;
grant execute on function public.support_can_read(uuid) to authenticated;

do $$ declare tab text; begin
 foreach tab in array array['support_threads','support_messages','support_files'] loop
   execute format('alter table public.%I enable row level security',tab);
   execute format('revoke all on public.%I from public,anon,authenticated',tab);
   execute format('grant select on public.%I to authenticated',tab);
   execute format('grant all on public.%I to service_role',tab);
   execute format('create policy account_live_guard on public.%I as restrictive for all to authenticated using(public.account_is_live()) with check(public.account_is_live())',tab);
 end loop;
end $$;
create policy support_thread_read on public.support_threads for select to authenticated using(public.support_can_read(id));
create policy support_message_read on public.support_messages for select to authenticated using(public.support_can_read(thread_id));
create policy support_file_read on public.support_files for select to authenticated using(public.support_can_read(thread_id) and (ready or uploaded_by=auth.uid()));

-- Serialize writes against customer deletion. Applies even to staff replies/uploads.
create function public.support_lock_thread(p_thread uuid) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare uid uuid;
begin
 select user_id into uid from public.support_threads where id=p_thread;
 if uid is null then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 perform 1 from auth.users where id=uid for key share;
 if not public.support_can_read(p_thread) then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 perform 1 from public.support_threads where id=p_thread for update;
end $$;
revoke all on function public.support_lock_thread(uuid) from public,anon,authenticated;

create function public.support_open_thread() returns public.support_threads
language plpgsql security definer set search_path = public, pg_catalog as $$
declare result public.support_threads; label text;
begin
 perform 1 from auth.users where id=auth.uid() for key share;
 if not public.account_is_live() then raise exception 'Authentication required' using errcode='42501'; end if;
 select left(coalesce(nullif(trim(concat_ws(' ',first_name,last_name)),''),email,'მომხმარებელი'),160) into label from public.users where id=auth.uid();
 insert into public.support_threads(user_id,customer_label) values(auth.uid(),coalesce(label,'მომხმარებელი'))
 on conflict(user_id) do nothing;
 select * into result from public.support_threads where user_id=auth.uid();
 return result;
end $$;

create function public.support_prepare_file(p_thread uuid,p_name text,p_mime text,p_size integer) returns public.support_files
language plpgsql security definer set search_path = public, pg_catalog as $$
declare result public.support_files; ext text;
begin
 perform public.support_lock_thread(p_thread);
 ext:=lower(substring(p_name from '\.([^.]+)$'));
 if length(p_name) not between 1 and 160 or p_name ~ '[/\\[:cntrl:]]' or p_size not between 1 and 10485760 or not coalesce(
   (p_mime='image/jpeg' and ext in ('jpg','jpeg')) or (p_mime='image/png' and ext='png') or
   (p_mime='image/webp' and ext='webp') or (p_mime='application/pdf' and ext='pdf') or
   (p_mime='text/plain' and ext='txt') or (p_mime='video/mp4' and ext='mp4') or
   (p_mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document' and ext='docx') or
   (p_mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' and ext='xlsx'),false)
 then raise exception 'Unsupported file'; end if;
 if (select count(*) from public.support_files where uploaded_by=auth.uid() and created_at>now()-interval '1 hour')>=30 then
   raise exception 'Upload rate limit';
 end if;
 insert into public.support_files(thread_id,uploaded_by,name,mime,size_bytes)
 values(p_thread,auth.uid(),p_name,p_mime,p_size) returning * into result;
 return result;
end $$;

create function public.support_send(p_thread uuid,p_id uuid,p_body text,p_file uuid default null) returns public.support_messages
language plpgsql security definer set search_path = public, pg_catalog as $$
declare result public.support_messages; f public.support_files; kind text;
begin
 perform public.support_lock_thread(p_thread);
 select * into result from public.support_messages where id=p_id and thread_id=p_thread and sender_id=auth.uid();
 if found then return result; end if; -- Safe retry after lost response.
 if p_body is null or length(p_body)>6000 or (length(trim(p_body))=0 and p_file is null) then raise exception 'Message required'; end if;
 if (select count(*) from public.support_messages where sender_id=auth.uid() and created_at>now()-interval '1 minute')>=30 then raise exception 'Message rate limit'; end if;
 if p_file is not null then
   select * into f from public.support_files where id=p_file and thread_id=p_thread and uploaded_by=auth.uid() and not ready for update;
   if not found or not exists(select 1 from storage.objects o where o.bucket_id='support-files' and o.name=p_thread::text||'/'||p_file::text
     and o.metadata->>'mimetype'=f.mime and (o.metadata->>'size')::bigint=f.size_bytes) then raise exception 'Upload incomplete'; end if;
   update public.support_files set ready=true where id=p_file;
 end if;
 select case when user_id=auth.uid() then 'customer' else 'staff' end into kind from public.support_threads where id=p_thread;
 insert into public.support_messages(id,thread_id,sender_id,sender_kind,body,file_id)
 values(p_id,p_thread,auth.uid(),kind,trim(p_body),p_file) returning * into result;
 update public.support_threads set last_message_at=result.created_at,last_seq=result.seq,last_sender_kind=kind,status='open' where id=p_thread;
 return result;
end $$;

create function public.support_mark_read(p_thread uuid,p_seq bigint) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare capped bigint;
begin
 perform public.support_lock_thread(p_thread);
 select least(p_seq,coalesce(max(seq),0)) into capped from public.support_messages where thread_id=p_thread;
 if exists(select 1 from public.support_threads where id=p_thread and user_id=auth.uid()) then
   update public.support_threads set customer_read_seq=greatest(customer_read_seq,capped) where id=p_thread and customer_read_seq<capped;
 else
   update public.support_threads set staff_read_seq=greatest(staff_read_seq,capped) where id=p_thread and staff_read_seq<capped;
 end if;
end $$;

create function public.support_manage_thread(p_thread uuid,p_action text) returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
 if not public.support_is_staff() then raise exception 'Staff MFA required' using errcode='42501'; end if;
 perform public.support_lock_thread(p_thread);
 if p_action='assign' then update public.support_threads set assigned_to=auth.uid() where id=p_thread;
 elsif p_action='unassign' then update public.support_threads set assigned_to=null where id=p_thread;
 elsif p_action in ('open','resolved') then update public.support_threads set status=p_action where id=p_thread;
 else raise exception 'Invalid action'; end if;
end $$;

revoke all on function public.support_open_thread(), public.support_prepare_file(uuid,text,text,integer), public.support_send(uuid,uuid,text,uuid), public.support_mark_read(uuid,bigint), public.support_manage_thread(uuid,text) from public,anon;
grant execute on function public.support_open_thread(), public.support_prepare_file(uuid,text,text,integer), public.support_send(uuid,uuid,text,uuid), public.support_mark_read(uuid,bigint), public.support_manage_thread(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('support-files','support-files',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf','text/plain','video/mp4','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);

create function public.support_file_allowed(p_name text,p_write boolean default false) returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
 select exists(select 1 from public.support_files f where p_name=f.thread_id::text||'/'||f.id::text
 and public.support_can_read(f.thread_id) and
 case when p_write then f.uploaded_by=auth.uid() and not f.ready else f.ready or f.uploaded_by=auth.uid() end);
$$;
revoke all on function public.support_file_allowed(text,boolean) from public,anon;
grant execute on function public.support_file_allowed(text,boolean) to authenticated;
-- Restrictive guard prevents older generic Storage policies from granting access.
create policy support_storage_scope on storage.objects as restrictive for all to authenticated
 using(bucket_id<>'support-files' or public.support_file_allowed(name,false))
 with check(bucket_id<>'support-files' or public.support_file_allowed(name,true));
create policy support_storage_read on storage.objects for select to authenticated using(bucket_id='support-files' and public.support_file_allowed(name,false));
create policy support_storage_insert on storage.objects for insert to authenticated with check(bucket_id='support-files' and public.support_file_allowed(name,true));
create policy support_storage_update on storage.objects for update to authenticated using(bucket_id='support-files' and public.support_file_allowed(name,true)) with check(bucket_id='support-files' and public.support_file_allowed(name,true));
-- Sent attachments are immutable; pending uploads may be cancelled by their uploader.
create policy support_storage_delete_guard on storage.objects as restrictive for delete to authenticated using(bucket_id<>'support-files' or public.support_file_allowed(name,true));
create policy support_storage_delete on storage.objects for delete to authenticated using(bucket_id='support-files' and public.support_file_allowed(name,true));
create function public.support_guard_storage() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
declare uid uuid;
begin
 if new.bucket_id='support-files' then
   select t.user_id into uid from public.support_files f join public.support_threads t on t.id=f.thread_id
   where new.name=f.thread_id::text||'/'||f.id::text and not f.ready;
   perform 1 from auth.users where id=uid for key share;
   if not found or exists(select 1 from public.account_deletions where user_id=uid) then raise exception 'Conversation unavailable'; end if;
 end if;
 return new;
end $$;
create trigger support_storage_guard before insert or update on storage.objects for each row execute function public.support_guard_storage();

-- Erasure snapshots attachments uploaded by either party, including pending files.
create function public.support_snapshot_deletion() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
 insert into public.account_deletion_files(user_id,bucket_id,object_name)
 select new.user_id,o.bucket_id,o.name from public.support_files f
 join public.support_threads t on t.id=f.thread_id
 join storage.objects o on o.bucket_id='support-files' and o.name=f.thread_id::text||'/'||f.id::text
 where t.user_id=new.user_id or f.uploaded_by=new.user_id on conflict do nothing;
 return new;
end $$;
create trigger support_deletion_manifest after insert on public.account_deletions for each row execute function public.support_snapshot_deletion();

-- Only INSERT/UPDATE subscriptions are used by clients; never broadcast deleted content.
alter publication supabase_realtime add table public.support_threads,public.support_messages;
