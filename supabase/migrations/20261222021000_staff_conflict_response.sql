-- A stale UI version is a business conflict, not a retriable serialization failure.
-- PostgREST may retry 40001 indefinitely; return an explicit HTTP 409 instead.
do $$ declare definition text; begin
 definition:=pg_get_functiondef('public.admin_staff_set(uuid,text,timestamptz)'::regprocedure);
 if strpos(definition,'40001')=0 then raise exception 'Unexpected staff conflict guard'; end if;
 execute replace(definition,'''40001''','''PT409''');
end $$;
