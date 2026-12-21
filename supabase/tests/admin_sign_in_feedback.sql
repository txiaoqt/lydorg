begin;
do $qa$
declare
  ident text := 'qa' || substr(replace(gen_random_uuid()::text,'-',''),1,14);
  secret text := gen_random_uuid()::text;
  id1 uuid;
  feedback jsonb;
  other jsonb;
  token text;
begin
  insert into public.admin_accounts(username,email,display_name,password_hash,role_id,is_active)
  values (ident,ident||'@example.invalid','Temporary QA',extensions.crypt(secret,extensions.gen_salt('bf',4)),
    (select id from public.roles where code='super_admin'),true) returning id into id1;
  select session_token into strict token from public.authenticate_admin_account(ident, secret);
  for i in 1..6 loop
    feedback := public.admin_sign_in_with_feedback(case when i%2=0 then ident else ident||'@example.invalid' end,'incorrect');
    other := public.admin_sign_in_with_feedback(ident||'missing','incorrect');
    if (feedback - 'timer_id' - 'retry_seconds') is distinct from (other - 'timer_id' - 'retry_seconds')
      or (i>=5 and (public.admin_lock_seconds((feedback->>'timer_id')::uuid) not between 895 and 900
        or public.admin_lock_seconds((other->>'timer_id')::uuid) not between 895 and 900
        or feedback->>'timer_id' = other->>'timer_id'))
      or (feedback->>'remaining')::int is distinct from greatest(5-i,0)
      or (i>=5 and (feedback->>'retry_minutes')::int is distinct from 15)
      then raise exception 'wrong feedback at %: %',i,feedback; end if;
  end loop;
  update admin_security.sign_in_state set locked_until=clock_timestamp()+interval '65 seconds' where account_id=id1;
  if public.admin_lock_seconds((feedback->>'timer_id')::uuid) <> 65 then raise exception 'incorrect time'; end if;
  perform public.unlock_admin_sign_in(token,id1);
  if public.admin_lock_seconds((feedback->>'timer_id')::uuid) <> 0 then raise exception 'timer still locked'; end if;
  if public.admin_sign_in_with_feedback(ident,secret)#>>'{account,session_token}' is null then raise exception 'session missing'; end if;
end;
$qa$;
select 'passed' as feedback;
rollback;
