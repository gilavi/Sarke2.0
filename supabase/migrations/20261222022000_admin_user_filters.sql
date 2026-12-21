-- Keep the original directory RPC for older consoles and staff-account search.
create function public.admin_users_filtered(p_search text default '',p_filter text default 'all',
 p_from date default null,p_to date default null,p_sort text default 'newest',
 p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path=public,pg_catalog as $$
declare result jsonb;
begin
 if not public.console_is_admin() then raise exception 'Administrator MFA required' using errcode='42501'; end if;
 if p_search is null or length(p_search)>120 or p_filter is null
  or p_filter not in ('all','active','inactive','lifetime','monthly','expired','expiring')
  or p_sort is null or p_sort not in ('newest','oldest','name','expiry')
  or p_from>p_to or p_offset is null or p_offset<0 or p_limit is null or p_limit<1 or p_limit>100 then
  raise exception 'Invalid directory query' using errcode='22023';
 end if;
 with matched as materialized (
  select * from public.admin_directory_rows() d
  where (p_filter='all' or (p_filter='active' and access_active) or (p_filter='inactive' and not access_active)
   or (p_filter='lifetime' and lifetime) or (p_filter='monthly' and access_active and not lifetime)
   or (p_filter='expired' and not lifetime and expires_at<=now())
   or (p_filter='expiring' and access_active and not lifetime and expires_at<=now()+interval '7 days'))
   and (trim(p_search)='' or strpos(lower(concat_ws(' ',email,first_name,last_name,id::text)),lower(trim(p_search)))>0)
   and (p_from is null or created_at >= (p_from::timestamp at time zone 'Asia/Tbilisi'))
   and (p_to is null or created_at < ((p_to+1)::timestamp at time zone 'Asia/Tbilisi'))
 ), ranked as (
  select d.*,row_number() over(order by
   case when p_sort='oldest' then created_at end asc nulls last,
   case when p_sort='name' then nullif(lower(trim(concat_ws(' ',first_name,last_name))),'') end asc nulls last,
   case when p_sort='expiry' and not lifetime then expires_at end asc nulls last,
   created_at desc nulls last,id desc) as position
  from matched d
 ), page as (select * from ranked order by position limit p_limit offset p_offset)
 select jsonb_build_object('total',(select count(*) from matched),
  'items',coalesce((select jsonb_agg(to_jsonb(page)-'position' order by position) from page),'[]'::jsonb),
  'as_of',now()) into result;
 return result;
end $$;
revoke all on function public.admin_users_filtered(text,text,date,date,text,integer,integer) from public,anon;
grant execute on function public.admin_users_filtered(text,text,date,date,text,integer,integer) to authenticated;
