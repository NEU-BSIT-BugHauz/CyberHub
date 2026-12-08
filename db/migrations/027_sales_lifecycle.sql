-- S4-DEV-07: preserve HopeDB's existing stamps and audit history.
-- The DBA should review/apply after migrations 024–026.
BEGIN;

ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT;

-- On fresh installations, provide the same ADD/EDIT/DELETE/RESTORE stamp
-- lifecycle. On legacy installations, respect a stamp supplied by an earlier
-- BEFORE trigger. Do not backfill or overwrite historical stamps.
CREATE OR REPLACE FUNCTION cyberhub_sale_lifecycle_stamp()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  operation TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.stamp IS NOT NULL THEN RETURN NEW; END IF;
    operation := 'ADD';
  ELSE
    IF NEW.stamp IS DISTINCT FROM OLD.stamp AND NEW.stamp IS NOT NULL THEN
      RETURN NEW;
    END IF;
    operation := CASE
      WHEN NEW.is_deleted AND NOT OLD.is_deleted THEN 'DELETE'
      WHEN NOT NEW.is_deleted AND OLD.is_deleted THEN 'RESTORE'
      ELSE 'EDIT'
    END;
  END IF;
  NEW.stamp := operation || ' ' ||
    to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  RETURN NEW;
END;
$$;

-- PostgreSQL runs triggers of the same kind alphabetically; use a late name
-- so existing HopeDB BEFORE stamp triggers can supply their original format.
DROP TRIGGER IF EXISTS zz_cyberhub_sales_stamp ON sales;
CREATE TRIGGER zz_cyberhub_sales_stamp
BEFORE INSERT OR UPDATE ON sales
FOR EACH ROW EXECUTE FUNCTION cyberhub_sale_lifecycle_stamp();

DROP TRIGGER IF EXISTS zz_cyberhub_salesdetail_stamp ON salesdetail;
CREATE TRIGGER zz_cyberhub_salesdetail_stamp
BEFORE INSERT OR UPDATE ON salesdetail
FOR EACH ROW EXECUTE FUNCTION cyberhub_sale_lifecycle_stamp();

COMMIT;
