set local lock_timeout = '3s';
-- Serialize attempts on the account row so aliases and concurrent requests share a window.
create schema if not exists admin_security;
revoke all on schema admin_security from public, anon, authenticated;
create table admin_security.sign_in_state (
  account_id uuid primary key references public.admin_accounts(id) on delete cascade,
  failures timestamptz[] not null,
  locked_until timestamptz
);
alter table admin_security.sign_in_state enable row level security;
revoke all on admin_security.sign_in_state from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.authenticate_admin_account(_username text, _password text)
 RETURNS TABLE(admin_id uuid, username citext, email citext, display_name text, session_token text, expires_at timestamp with time zone, is_email_verified boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  _admin public.admin_accounts%rowtype;
  _session_token text;
  _expires_at timestamptz;
  _at timestamptz;
  _until timestamptz;
  _recent timestamptz[];
  _clean_identifier text;
  _timeout_mins integer := 30;
  _is_email_verified boolean := true;
BEGIN
  _clean_identifier := lower(trim(coalesce(_username, '')));

  SELECT *
  INTO _admin
  FROM public.admin_accounts aa
  WHERE aa.is_active = true
    AND (lower(aa.email::text) = _clean_identifier OR lower(aa.username::text) = _clean_identifier)
  LIMIT 1 FOR UPDATE;

  _at := clock_timestamp();
  IF _admin.id IS NOT NULL THEN
    SELECT s.locked_until, ARRAY(
      SELECT ts FROM unnest(s.failures) ts WHERE ts > _at - interval '15 minutes'
    ) INTO _until, _recent
    FROM admin_security.sign_in_state s WHERE s.account_id = _admin.id;
  END IF;

  IF _admin.id IS NULL OR _until > _at OR
     _admin.password_hash IS DISTINCT FROM extensions.crypt(_password, _admin.password_hash)
     OR _password IS NULL OR _admin.password_hash IS NULL THEN
    INSERT INTO public.activity_logs(action, related_type, related_id, description, metadata)
    VALUES ('admin_sign_in_failed', 'admin_account', _admin.id,
      'Administrator sign-in failed.', public.extract_audit_request_metadata());

    IF _admin.id IS NOT NULL AND (_until IS NULL OR _until <= _at) THEN
      _recent := array_append(_recent, _at);
      _until := NULL;
      IF cardinality(_recent) >= 5 THEN
        _until := _at + interval '15 minutes';
        _recent := '{}';
        INSERT INTO public.activity_logs(action, related_type, related_id, description, metadata)
        VALUES ('admin_sign_in_locked', 'admin_account', _admin.id,
          'Administrator sign-in locked for 15 minutes.', jsonb_build_object('locked_until', _until));
      END IF;
      INSERT INTO admin_security.sign_in_state VALUES (_admin.id, _recent, _until)
      ON CONFLICT (account_id) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until;
    END IF;
    RETURN;
  END IF;

  DELETE FROM admin_security.sign_in_state WHERE account_id = _admin.id;

  -- 1. Authoritative Administrator Email Verification Resolution
  -- Checks auth.users for confirmed_at, email_confirmed_at, or email_verified metadata
  SELECT coalesce(
    u.email_confirmed_at IS NOT NULL
    OR u.confirmed_at IS NOT NULL
    OR coalesce((u.raw_user_meta_data->>'email_verified')::boolean, false)
    OR coalesce((u.raw_app_meta_data->>'email_verified')::boolean, false),
    true
  )
  INTO _is_email_verified
  FROM auth.users u
  WHERE u.id = _admin.id OR lower(u.email) = lower(_admin.email::text)
  ORDER BY (u.id = _admin.id) DESC, u.created_at DESC
  LIMIT 1;

  -- If no corresponding auth.users entry exists (e.g. system/seeded admin), default to true
  IF _is_email_verified IS NULL THEN
    _is_email_verified := true;
  END IF;

  -- 2. Load dynamic session timeout setting (default 30 minutes)
  SELECT coalesce((s.value_json)::integer, 30)
  INTO _timeout_mins
  FROM public.admin_system_settings s
  WHERE s.setting_key = 'security.admin_session_timeout_minutes';

  IF _timeout_mins IS NULL OR _timeout_mins < 5 THEN
    _timeout_mins := 30;
  END IF;

  _session_token := encode(extensions.gen_random_bytes(32), 'hex');
  _expires_at := now() + (_timeout_mins || ' minutes')::interval;

  -- 3. Create Admin Session
  INSERT INTO public.admin_sessions (
    admin_id,
    token_hash,
    expires_at
  )
  VALUES (
    _admin.id,
    encode(extensions.digest(_session_token, 'sha256'), 'hex'),
    _expires_at
  );

  -- 4. Record Administrator Sign-In Audit if enabled
  IF public.is_audit_logging_enabled('login') THEN
    INSERT INTO public.activity_logs (
      actor_user_id,
      organization_id,
      action,
      related_type,
      related_id,
      description,
      metadata
    )
    VALUES (
      _admin.id,
      NULL,
      'admin_sign_in',
      'admin_session',
      _admin.id,
      'Administrator signed in: ' || coalesce(_admin.display_name, _admin.username::text),
      public.extract_audit_request_metadata()
    );
  END IF;

  -- 5. Return authentication record with computed is_email_verified
  RETURN QUERY
  SELECT
    _admin.id,
    _admin.username,
    _admin.email,
    _admin.display_name,
    _session_token,
    _expires_at,
    _is_email_verified;
END;
$function$;

create function public.unlock_admin_sign_in(_session_token text, _target uuid)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare
  actor uuid;
begin
  select a.id into actor from public.validate_admin_session_token(_session_token) v
  join public.admin_accounts a on a.id = v.admin_id
  join public.roles r on r.id = a.role_id
  where r.code = 'super_admin';
  if actor is null then
    raise exception 'Super Admin session required.' using errcode = '42501';
  end if;
  perform 1 from public.admin_accounts where id = _target for update;
  delete from admin_security.sign_in_state where account_id = _target and locked_until > clock_timestamp();
  if not found then return false; end if;
  insert into public.activity_logs(actor_user_id, action, related_type, related_id, description, metadata)
  values (actor, 'admin_sign_in_unlocked', 'admin_account', _target,
    'Super Admin unlocked administrator sign-in.', public.extract_audit_request_metadata());
  return true;
end;
$$;
revoke all on function public.unlock_admin_sign_in(text, uuid) from public;
grant execute on function public.unlock_admin_sign_in(text, uuid) to anon, authenticated;

-- Restrict new uploads only. Existing objects and access policies are unchanged.
do $$
declare
  pdf constant text := 'application/pdf';
  docx constant text := 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  xlsx constant text := 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  images constant text[] := array['image/jpeg','image/png','image/webp'];
begin
  update storage.buckets b set file_size_limit = p.mib * 1048576, allowed_mime_types = p.types
  from (values
    ('brand-logo',5,images || array['image/svg+xml']),
    ('news-release-images',5,images),
    ('budget-request-files',10,array[pdf]),
    ('liquidation-report-files',10,array[pdf]),
    ('registration-seed-file',10,array[pdf]),
    ('organization-documents',10,images || array[pdf]),
    ('move-files',10,array[pdf,'image/jpeg','image/png',docx]),
    ('transparency-attachments',10,array[pdf,'image/jpeg','image/png',docx]),
    ('template-files',15,array[pdf,docx,xlsx,'application/msword','application/vnd.ms-excel']),
    ('ypop-files',10,array[pdf,'image/jpeg','image/png',docx,xlsx,'application/msword','text/plain'])
  ) p(bucket,mib,types)
  where b.id = p.bucket;
end;
$$;
