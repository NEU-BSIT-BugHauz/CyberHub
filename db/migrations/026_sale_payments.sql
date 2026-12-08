-- S4-DEV-03: Official receipts, matching HopeDB's payment table.
-- Preserve existing receipt numbers and legacy audit/stamp triggers.
BEGIN;

CREATE TABLE IF NOT EXISTS payment (
  orno VARCHAR(8) PRIMARY KEY,
  paydate DATE NOT NULL,
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  transno VARCHAR(8) NOT NULL REFERENCES sales(transno) ON DELETE RESTRICT
);

ALTER TABLE payment
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60);

CREATE INDEX IF NOT EXISTS idx_payment_active_transaction
  ON payment (transno, paydate, orno) WHERE is_deleted = FALSE;

-- Existing rows are not changed. The application refuses to accept further
-- payments on a transaction with invalid legacy amounts or missing prices.
DROP TRIGGER IF EXISTS trg_audit_payment ON payment;
CREATE TRIGGER trg_audit_payment
AFTER INSERT OR UPDATE OR DELETE ON payment
FOR EACH ROW EXECUTE FUNCTION audit_user();

COMMIT;
