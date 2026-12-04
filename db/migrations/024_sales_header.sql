-- S4-DEV-01: Sales headers using the original HopeDB column names and 8-digit
-- transaction numbers. Customer numbers now support the portal's CUST IDs.
-- The DBA should review/apply before deployment; existing rows are preserved.
BEGIN;

CREATE TABLE IF NOT EXISTS sales (
  transno VARCHAR(8) PRIMARY KEY,
  salesdate DATE NOT NULL,
  custno VARCHAR(20) NOT NULL REFERENCES customer(custno) ON DELETE RESTRICT,
  empno VARCHAR(5) NOT NULL REFERENCES employee(empno) ON DELETE RESTRICT
);

-- Do not overwrite or truncate existing customer codes.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sales'
      AND column_name = 'custno' AND data_type = 'character varying'
      AND character_maximum_length < 20
  ) THEN
    ALTER TABLE sales ALTER COLUMN custno TYPE VARCHAR(20);
  END IF;
END $$;

-- Keep existing soft-delete metadata; lifecycle operations belong to S4-DEV-07.
ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

-- If sales was created independently of migration 015, align its customer FK.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'sales'::regclass AND confrelid = 'customer'::regclass
      AND contype = 'f'
  ) THEN
    ALTER TABLE sales ADD CONSTRAINT fk_sales_customer
      FOREIGN KEY (custno) REFERENCES customer(custno) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'sales'::regclass AND confrelid = 'employee'::regclass
      AND contype = 'f'
  ) THEN
    ALTER TABLE sales ADD CONSTRAINT fk_sales_employee
      FOREIGN KEY (empno) REFERENCES employee(empno) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sales_active_date
  ON sales (salesdate DESC, transno DESC) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_sales_customer
  ON sales (custno);

DROP TRIGGER IF EXISTS trg_audit_sales ON sales;
CREATE TRIGGER trg_audit_sales
AFTER INSERT OR UPDATE OR DELETE ON sales
FOR EACH ROW EXECUTE FUNCTION audit_user();

COMMIT;
