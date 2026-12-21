-- Preserve the original login RPC and its empty result on failure for older clients.
-- Mirror the same rolling window for unrecognized identifiers without storing their text.
create table admin_security.unmatched_attempts (
  identifier_hash bytea primary key,
  failures timestamptz[] not null,
  expires_at timestamptz not null
);
create index unmatched_attempts_expiry on admin_security.unmatched_attempts(expires_at);
alter table admin_security.unmatched_attempts enable row level security;
revoke all on admin_security.unmatched_attempts from public, anon, authenticated;

create function public.admin_sign_in_with_feedback(_username text, _password text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  ident text := lower(trim(coalesce(_username, '')));
  key_hash bytea := extensions.digest(ident, 'sha256');
  account uuid;
  result jsonb;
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
    select s.failures, s.locked_until into recent, deadline
    from admin_security.sign_in_state s where s.account_id = account;
    at_time := clock_timestamp();
  else
    delete from admin_security.unmatched_attempts where identifier_hash in (
      select identifier_hash from admin_security.unmatched_attempts
      where expires_at <= now() order by expires_at limit 50 for update skip locked
    );
    insert into admin_security.unmatched_attempts values (key_hash, '{}', now())
      on conflict do nothing;
    select failures, expires_at into recent, deadline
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
    return jsonb_build_object('remaining', 0, 'retry_minutes', ceil(extract(epoch from deadline - at_time)/60));
  end if;
  return jsonb_build_object('remaining', 5 - cardinality(recent));
end;
$$;
revoke all on function public.admin_sign_in_with_feedback(text,text) from public;
grant execute on function public.admin_sign_in_with_feedback(text,text) to anon, authenticated;
