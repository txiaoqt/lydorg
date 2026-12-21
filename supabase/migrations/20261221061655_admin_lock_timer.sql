set local lock_timeout = '3s';
-- Read-only status by opaque receipt. No identifier or password is needed for polling.
alter table admin_security.sign_in_state add column timer_id uuid default gen_random_uuid() not null unique;
alter table admin_security.unmatched_attempts add column timer_id uuid default gen_random_uuid() not null unique;

-- An expired receipt must never expose a subsequent lockout on the same row.
create function admin_security.rotate_timer_id() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.timer_id := gen_random_uuid();
  return new;
end;
$$;
create trigger rotate_timer before update on admin_security.sign_in_state
  for each row when (old.locked_until is not null and new.locked_until is null)
  execute function admin_security.rotate_timer_id();
create trigger rotate_timer before update on admin_security.unmatched_attempts
  for each row when (cardinality(old.failures) >= 5 and cardinality(new.failures) < 5)
  execute function admin_security.rotate_timer_id();

create function public.admin_lock_seconds(_timer_id uuid) returns integer
language sql security definer set search_path = pg_catalog as $$
  select greatest(0, ceil(extract(epoch from max(deadline) - clock_timestamp()))::integer)
  from (
    select locked_until as deadline from admin_security.sign_in_state where timer_id = _timer_id
    union all
    select expires_at from admin_security.unmatched_attempts
      where timer_id = _timer_id and cardinality(failures) >= 5
  ) timers;
$$;
revoke all on function public.admin_lock_seconds(uuid) from public;
grant execute on function public.admin_lock_seconds(uuid) to anon, authenticated;

create or replace function public.admin_sign_in_with_feedback(_username text, _password text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  ident text := lower(trim(coalesce(_username, '')));
  key_hash bytea := extensions.digest(ident, 'sha256');
  account uuid;
  result jsonb;
  receipt uuid;
  recent timestamptz[];
  deadline timestamptz;
  at_time timestamptz;
  window_size constant interval := interval '15 minutes';
begin
  select a.id into account from public.admin_accounts a
  where a.is_active and (lower(a.username::text) = ident or lower(a.email::text) = ident)
  limit 1 for update;

  select to_jsonb(session_row) into result
  from public.authenticate_admin_account(_username, _password) session_row;
  if result is not null then
    return jsonb_build_object('account', result);
  end if;

  if account is not null then
    select s.failures, s.locked_until, s.timer_id into recent, deadline, receipt
    from admin_security.sign_in_state s where s.account_id = account;
    at_time := clock_timestamp();
  else
    delete from admin_security.unmatched_attempts where identifier_hash in (
      select identifier_hash from admin_security.unmatched_attempts
      where expires_at <= now() order by expires_at limit 50 for update skip locked
    );
    insert into admin_security.unmatched_attempts values (key_hash, '{}', now())
      on conflict do nothing;
    select failures, expires_at, timer_id into recent, deadline, receipt
      from admin_security.unmatched_attempts where identifier_hash = key_hash for update;
    at_time := clock_timestamp();
    if cardinality(recent) < 5 or deadline <= at_time then
      recent := array_append(array(select t from unnest(recent) t where t > at_time - window_size), at_time);
      update admin_security.unmatched_attempts set failures = recent, expires_at = at_time + window_size
        where identifier_hash = key_hash;
      deadline := case when cardinality(recent) >= 5 then at_time + window_size end;
    end if;
  end if;

  if deadline > at_time then
    return jsonb_build_object('remaining', 0, 'timer_id', receipt,
      'retry_seconds', ceil(extract(epoch from deadline - at_time)), 'retry_minutes', ceil(extract(epoch from deadline - at_time)/60));
  end if;
  return jsonb_build_object('remaining', 5 - cardinality(recent));
end;
$$;
revoke all on function public.admin_sign_in_with_feedback(text,text) from public;
grant execute on function public.admin_sign_in_with_feedback(text,text) to anon, authenticated;
