-- S4-DEV-02: Sale line items, keeping HopeDB's (transno, prodcode) primary key.
-- Existing delete/stamp/audit triggers are left intact.
BEGIN;

CREATE TABLE IF NOT EXISTS salesdetail (
  transno VARCHAR(8) NOT NULL REFERENCES sales(transno) ON DELETE RESTRICT,
  prodcode VARCHAR(6) NOT NULL REFERENCES product(prodcode) ON DELETE RESTRICT,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (transno, prodcode)
);

ALTER TABLE salesdetail
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stamp VARCHAR(60),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT NULL,
  ADD COLUMN IF NOT EXISTS unitprice NUMERIC(10,2) CHECK (unitprice > 0),
  ADD COLUMN IF NOT EXISTS price_effdate DATE;

-- The original schema calculated prices from history and did not save a price.
-- Snapshot an available effective price for legacy active lines, never replacing
-- a saved price or guessing a price for a product with no matching history.
WITH legacy_prices AS (
  SELECT d.transno, d.prodcode, ph.unitprice, ph.effdate
  FROM salesdetail d
  JOIN sales s ON s.transno = d.transno
  JOIN LATERAL (
    SELECT ph.unitprice, ph.effdate
    FROM pricehist ph
    WHERE ph.prodcode = d.prodcode AND ph.effdate <= s.salesdate
      AND ph.is_deleted = FALSE AND ph.unitprice > 0
    ORDER BY ph.effdate DESC LIMIT 1
  ) ph ON TRUE
  WHERE d.unitprice IS NULL AND d.is_deleted = FALSE AND s.is_deleted = FALSE
)
UPDATE salesdetail d
SET unitprice = p.unitprice, price_effdate = p.effdate
FROM legacy_prices p
WHERE d.transno = p.transno AND d.prodcode = p.prodcode AND d.unitprice IS NULL;

CREATE INDEX IF NOT EXISTS idx_salesdetail_active_product
  ON salesdetail (prodcode, transno) WHERE is_deleted = FALSE;

DROP TRIGGER IF EXISTS trg_audit_salesdetail ON salesdetail;
CREATE TRIGGER trg_audit_salesdetail
AFTER INSERT OR UPDATE OR DELETE ON salesdetail
FOR EACH ROW EXECUTE FUNCTION audit_user();

COMMIT;
