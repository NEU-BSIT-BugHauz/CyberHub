-- S4-DBA-05: Enforce and verify delete restrictions on sales with details or payments

CREATE OR REPLACE FUNCTION fn_prevent_sale_delete_with_children()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM saledetail WHERE transno = OLD.transno) THEN
    RAISE EXCEPTION 'Cannot delete sale %: existing line items found in saledetail.', OLD.transno
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (SELECT 1 FROM payment WHERE transno = OLD.transno) THEN
    RAISE EXCEPTION 'Cannot delete sale %: existing payments found in payment.', OLD.transno
      USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_sale_delete_with_children ON sales;
CREATE TRIGGER trg_prevent_sale_delete_with_children
  BEFORE DELETE ON sales
  FOR EACH ROW
  EXECUTE FUNCTION fn_prevent_sale_delete_with_children();
