-- Store the semester a request belongs to, scoped to the active qualified YPOP period.
-- Existing rows remain untouched and use the activity-date/creation-date fallback below.
ALTER TABLE public.budget_requests
  ADD COLUMN IF NOT EXISTS budget_semester_key text;

COMMENT ON COLUMN public.budget_requests.budget_semester_key IS
  'Canonical YYYY-1 / YYYY-2 semester assigned by the database when the budget request is created.';

CREATE INDEX IF NOT EXISTS idx_budget_requests_org_semester
  ON public.budget_requests (organization_id, budget_semester_key)
  WHERE is_seeded_sample_data IS NOT TRUE
    AND budget_semester_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.derive_budget_semester_key(
  _semester_label text,
  _period_key text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  WITH normalized AS (
    SELECT
      COALESCE(
        substring(COALESCE(_semester_label, '') FROM '(20[0-9]{2})'),
        substring(COALESCE(_period_key, '') FROM '^[sS][12][-_](20[0-9]{2})')
      ) AS semester_year,
      CASE
        WHEN COALESCE(_semester_label, '') ~* '(first|1st|semester[[:space:]]*1)' THEN '1'
        WHEN COALESCE(_semester_label, '') ~* '(second|2nd|semester[[:space:]]*2)' THEN '2'
        ELSE substring(COALESCE(_period_key, '') FROM '^[sS]([12])[-_]')
      END AS semester_number
  )
  SELECT CASE
    WHEN semester_year IS NOT NULL AND semester_number IS NOT NULL
      THEN semester_year || '-' || semester_number
    ELSE NULL
  END
  FROM normalized;
$function$;

CREATE OR REPLACE FUNCTION public.budget_request_semester_scope(
  _stored_semester_key text,
  _activity_date date,
  _created_at timestamptz
)
RETURNS text
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  WITH request_date AS (
    SELECT COALESCE(_activity_date, (_created_at AT TIME ZONE 'Asia/Manila')::date) AS value
  )
  SELECT COALESCE(
    NULLIF(btrim(_stored_semester_key), ''),
    CASE
      WHEN value IS NULL THEN NULL
      ELSE EXTRACT(YEAR FROM value)::integer::text || '-' ||
        CASE WHEN EXTRACT(MONTH FROM value) <= 6 THEN '1' ELSE '2' END
    END
  )
  FROM request_date;
$function$;

CREATE OR REPLACE FUNCTION public.find_organization_active_budget_semester(
  _organization_id uuid
)
RETURNS TABLE (budget_semester_key text, semester_label text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT
    public.derive_budget_semester_key(period.semester_label, period.semester_key),
    period.semester_label
  FROM (
    SELECT yp.id, yp.semester_key, yp.semester_label
    FROM public.ypop_periods yp
    WHERE yp.status::text = 'open'
      AND yp.id = (
        SELECT current_period.id
        FROM public.ypop_periods current_period
        WHERE current_period.status::text = 'open'
        ORDER BY current_period.created_at DESC
        LIMIT 1
      )
  ) period
  JOIN public.ypop_entries entry
    ON entry.semester = period.semester_key
   AND entry.organization_id = _organization_id
   AND entry.status::text = 'qualified'
  WHERE public.derive_budget_semester_key(period.semester_label, period.semester_key) IS NOT NULL
  ORDER BY entry.created_at DESC, entry.id DESC
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.derive_budget_semester_key(text, text)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.budget_request_semester_scope(text, date, timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.find_organization_active_budget_semester(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.find_budget_request_submission_blocker_for_semester(
  _organization_id uuid,
  _semester_key text,
  _semester_label text,
  _exclude_budget_request_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT jsonb_build_object(
    'kind', CASE WHEN br.status::text = 'draft' THEN 'draft' ELSE 'ongoing_budget_request' END,
    'block_reason', CASE
      WHEN br.status::text IN ('budget_released', 'completed') THEN 'semester_released'
      WHEN br.status::text IN (
        'awaiting_release', 'approved', 'approved_green',
        'approved_for_ftf_green', 'hard_copy_submitted'
      ) THEN 'approved_for_semester'
      ELSE 'request_in_progress'
    END,
    'budget_request_id', br.id,
    'activity_title', br.activity_title,
    'budget_status', br.status::text,
    'semester_key', _semester_key,
    'semester_label', COALESCE(NULLIF(btrim(_semester_label), ''), _semester_key),
    'liquidation_report_id', lr.id,
    'liquidation_status', lr.status
  )
  FROM public.budget_requests br
  LEFT JOIN LATERAL (
    SELECT report.id, report.status::text AS status
    FROM public.liquidation_reports report
    WHERE report.budget_request_id = br.id
      AND report.is_seeded_sample_data IS NOT TRUE
    ORDER BY report.updated_at DESC, report.created_at DESC, report.id DESC
    LIMIT 1
  ) lr ON TRUE
  WHERE br.organization_id = _organization_id
    AND br.id IS DISTINCT FROM _exclude_budget_request_id
    AND br.is_seeded_sample_data IS NOT TRUE
    AND (
      br.status::text IN (
        'draft', 'submitted', 'under_review', 'needs_revision',
        'awaiting_release', 'approved', 'approved_green',
        'approved_for_ftf_green', 'hard_copy_submitted',
        'budget_released', 'completed'
      )
    )
    AND (
      br.budget_semester_key = _semester_key
      OR (
        br.budget_semester_key IS NULL
        AND public.budget_request_semester_scope(NULL, br.activity_date, br.created_at) = _semester_key
      )
    )
  ORDER BY
    CASE
      WHEN br.status::text IN ('budget_released', 'completed') THEN 0
      WHEN br.status::text IN (
        'awaiting_release', 'approved', 'approved_green',
        'approved_for_ftf_green', 'hard_copy_submitted'
      ) THEN 1
      WHEN br.status::text = 'draft' THEN 2
      ELSE 3
    END,
    br.created_at DESC,
    br.id DESC
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.find_budget_request_submission_blocker_for_semester(uuid, text, text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.find_budget_request_submission_blocker(_organization_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  _semester_key text;
  _semester_label text;
BEGIN
  SELECT active.budget_semester_key, active.semester_label
  INTO _semester_key, _semester_label
  FROM public.find_organization_active_budget_semester(_organization_id) active
  LIMIT 1;

  IF _semester_key IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN public.find_budget_request_submission_blocker_for_semester(
    _organization_id, _semester_key, _semester_label, NULL
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.find_budget_request_submission_blocker(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_organization_budget_submission_blocker(_organization_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.organization_profiles profile
    WHERE profile.id = _organization_id
      AND profile.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'You are not authorized to check this organization budget request.';
  END IF;

  RETURN public.find_budget_request_submission_blocker(_organization_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_organization_budget_submission_blocker(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_organization_budget_submission_blocker(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_budget_request_submission_blocker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  _blocker jsonb;
  _title text;
  _semester_key text;
  _semester_label text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF auth.uid() IS NOT NULL
       AND NEW.budget_semester_key IS DISTINCT FROM OLD.budget_semester_key THEN
      RAISE EXCEPTION 'The semester assigned to a budget request cannot be changed.';
    END IF;

    -- Re-submitting an existing draft or revision is still checked against the
    -- semester it was assigned to, while excluding the request being updated.
    IF NEW.status::text = 'submitted' AND OLD.status::text IS DISTINCT FROM NEW.status::text THEN
      PERFORM 1
      FROM public.organization_profiles profile
      WHERE profile.id = NEW.organization_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'A valid organization profile is required before submitting a budget request.';
      END IF;

      _semester_key := COALESCE(
        NULLIF(btrim(NEW.budget_semester_key), ''),
        public.budget_request_semester_scope(NULL, OLD.activity_date, OLD.created_at)
      );
      IF _semester_key IS NULL THEN
        RAISE EXCEPTION 'A semester could not be determined for this budget request.';
      END IF;
      NEW.budget_semester_key := _semester_key;

      _blocker := public.find_budget_request_submission_blocker_for_semester(
        NEW.organization_id, _semester_key, _semester_key, OLD.id
      );
      IF _blocker IS NOT NULL THEN
        _title := COALESCE(NULLIF(_blocker->>'activity_title', ''), 'the existing activity');
        IF _blocker->>'block_reason' = 'semester_released' THEN
          RAISE EXCEPTION 'A budget for % has already been released. A new budget request is available next semester.', _blocker->>'semester_label';
        ELSIF _blocker->>'block_reason' = 'approved_for_semester' THEN
          RAISE EXCEPTION 'The budget request for "%" has already been approved for %. A new request is available next semester.', _title, _blocker->>'semester_label';
        ELSIF _blocker->>'kind' = 'draft' THEN
          RAISE EXCEPTION 'A saved budget request draft already exists for "%". Continue that draft instead of creating another one.', _title;
        ELSE
          RAISE EXCEPTION 'The budget request for "%" is still ongoing. Continue that request or submit another after it is rejected.', _title;
        END IF;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  -- Sample fixtures are exempt and must not prevent organization submissions.
  IF NEW.is_seeded_sample_data IS TRUE AND auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- Serialize submissions for an organization before checking its semester.
  PERFORM 1
  FROM public.organization_profiles profile
  WHERE profile.id = NEW.organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A valid organization profile is required before creating a budget request.';
  END IF;

  SELECT active.budget_semester_key, active.semester_label
  INTO _semester_key, _semester_label
  FROM public.find_organization_active_budget_semester(NEW.organization_id) active
  LIMIT 1;

  IF _semester_key IS NULL AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'A qualified YPOP validation in the active period is required before creating a budget request.';
  END IF;

  -- Trusted server-side seed/maintenance writes without an active YPOP period
  -- retain the existing activity-date/creation-date fallback.
  _semester_key := COALESCE(
    _semester_key,
    public.budget_request_semester_scope(NULL, NEW.activity_date, COALESCE(NEW.created_at, clock_timestamp()))
  );
  IF _semester_key IS NOT NULL THEN
    NEW.budget_semester_key := _semester_key;
  END IF;

  IF _semester_key IS NULL THEN
    RETURN NEW;
  END IF;

  _blocker := public.find_budget_request_submission_blocker_for_semester(
    NEW.organization_id, _semester_key, _semester_label, NULL
  );
  IF _blocker IS NULL THEN
    RETURN NEW;
  END IF;

  _title := COALESCE(NULLIF(_blocker->>'activity_title', ''), 'the existing activity');
  IF _blocker->>'block_reason' = 'semester_released' THEN
    RAISE EXCEPTION 'A budget for % has already been released. A new budget request is available next semester.', _blocker->>'semester_label';
  ELSIF _blocker->>'block_reason' = 'approved_for_semester' THEN
    RAISE EXCEPTION 'The budget request for "%" has already been approved for %. A new request is available next semester.', _title, _blocker->>'semester_label';
  ELSIF _blocker->>'kind' = 'draft' THEN
    RAISE EXCEPTION 'A saved budget request draft already exists for "%". Continue that draft instead of creating another one.', _title;
  ELSE
    RAISE EXCEPTION 'The budget request for "%" is still ongoing. Continue that request or submit another after it is rejected.', _title;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_budget_request_submission_blocker()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_budget_request_submission_blocker ON public.budget_requests;
CREATE TRIGGER trg_budget_request_submission_blocker
  BEFORE INSERT OR UPDATE ON public.budget_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_budget_request_submission_blocker();
