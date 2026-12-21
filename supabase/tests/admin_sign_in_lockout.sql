begin;
do $test$
declare
  ident text := 'qa' || substr(replace(gen_random_uuid()::text,'-',''),1,14);
  secret text := gen_random_uuid()::text;
  target uuid;
  token text;
  deadline timestamptz;
begin
  insert into public.admin_accounts(username,email,display_name,password_hash,role_id,is_active)
  values (ident,ident||'@example.invalid','Temporary QA',extensions.crypt(secret,extensions.gen_salt('bf',4)),
    (select id from public.roles where code='super_admin'),true) returning id into target;
  select session_token into strict token from public.authenticate_admin_account(ident,secret);
  insert into admin_security.sign_in_state values(target,array[now()-interval '16 minutes'],null);
  for i in 1..5 loop
    perform * from public.authenticate_admin_account(case when i%2=0 then ident else ident||'@example.invalid' end,'incorrect');
    if found then raise exception 'unexpected success'; end if;
    select locked_until into deadline from admin_security.sign_in_state where account_id=target;
    if (deadline is not null) <> (i=5) then raise exception 'threshold'; end if;
  end loop;
  if deadline is null or deadline < now()+interval '15 minutes' then raise exception 'duration'; end if;
  perform * from public.authenticate_admin_account(ident,secret);
  if found then raise exception 'lock failed'; end if;
  if (select count(*) from public.activity_logs where related_id=target and action='admin_sign_in_failed') <> 6
    or (select count(*) from public.activity_logs where related_id=target and action='admin_sign_in_locked') <> 1 then raise exception 'audit'; end if;
  begin
    perform public.unlock_admin_sign_in(null,target);
    raise exception 'unauthorized unlock';
  exception when insufficient_privilege then null; end;
  update public.admin_accounts set role_id=(select id from public.roles where code <> 'super_admin' limit 1) where id=target;
  begin
    perform public.unlock_admin_sign_in(token,target);
    raise exception 'regular admin unlock';
  exception when insufficient_privilege then null; end;
  update public.admin_accounts set role_id=(select id from public.roles where code='super_admin') where id=target;
  if not public.unlock_admin_sign_in(token,target) then raise exception 'unlock'; end if;
  insert into admin_security.sign_in_state values(target,'{}',now()-interval '1 second');
  perform * from public.authenticate_admin_account(ident,secret);
  if not found then raise exception 'expiry'; end if;
  if exists(select from admin_security.sign_in_state where account_id=target) then raise exception 'reset'; end if;
end;
$test$;
select 'passed' as lockout_test;
rollback;
