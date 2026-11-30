-- Give issued certificates a stable, readable BLC number while keeping UUIDs internal.
CREATE SEQUENCE IF NOT EXISTS public.liquidation_certificate_reference_seq AS bigint;

ALTER TABLE public.liquidation_reports
  ADD COLUMN IF NOT EXISTS certificate_reference text;

COMMENT ON COLUMN public.liquidation_reports.certificate_reference IS
  'Stable public certificate reference assigned as BLC-0001 when a real liquidation report is finalized.';

-- Assign existing finalized, non-seeded reports in a deterministic historical order.
WITH ranked_reports AS (
  SELECT
    report.id,
    row_number() OVER (
      ORDER BY report.completed_at NULLS LAST, report.created_at, report.id
    ) AS serial_number
  FROM public.liquidation_reports report
  WHERE report.status::text = 'completed_liquidated'
    AND report.is_seeded_sample_data IS NOT TRUE
)
UPDATE public.liquidation_reports report
SET certificate_reference = 'BLC-' || CASE
  WHEN ranked.serial_number < 10000 THEN lpad(ranked.serial_number::text, 4, '0')
  ELSE ranked.serial_number::text
END
FROM ranked_reports ranked
WHERE report.id = ranked.id
  AND NULLIF(btrim(report.certificate_reference), '') IS NULL;

DO $migration$
DECLARE
  _last_serial bigint;
BEGIN
  SELECT COALESCE(
    MAX(substring(report.certificate_reference FROM '^BLC-([0-9]+)$')::bigint),
    0
  )
  INTO _last_serial
  FROM public.liquidation_reports report
  WHERE report.certificate_reference ~ '^BLC-[0-9]+$';

  PERFORM pg_catalog.setval(
    'public.liquidation_certificate_reference_seq',
    GREATEST(_last_serial, 1),
    _last_serial > 0
  );
END;
$migration$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_liquidation_reports_certificate_reference
  ON public.liquidation_reports (certificate_reference)
  WHERE certificate_reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_liquidation_certificate_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  _serial_number bigint;
BEGIN
  -- This number is database-owned. Preserve the existing value on updates and
  -- ignore any client-supplied value on insert.
  IF TG_OP = 'UPDATE' THEN
    NEW.certificate_reference := OLD.certificate_reference;
  ELSE
    NEW.certificate_reference := NULL;
  END IF;

  IF NEW.status::text = 'completed_liquidated'
     AND NEW.is_seeded_sample_data IS NOT TRUE
     AND NULLIF(btrim(NEW.certificate_reference), '') IS NULL THEN
    _serial_number := pg_catalog.nextval('public.liquidation_certificate_reference_seq');
    NEW.certificate_reference := 'BLC-' || CASE
      WHEN _serial_number < 10000 THEN lpad(_serial_number::text, 4, '0')
      ELSE _serial_number::text
    END;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.assign_liquidation_certificate_reference()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE public.liquidation_certificate_reference_seq
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_liquidation_certificate_reference ON public.liquidation_reports;
CREATE TRIGGER trg_liquidation_certificate_reference
  BEFORE INSERT OR UPDATE ON public.liquidation_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_liquidation_certificate_reference();
