-- S4-DBA-05: hard deletes block all children, soft deletes block active children.
CREATE OR REPLACE FUNCTION public.fn_prevent_sale_delete_with_children()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE hard_delete BOOLEAN := TG_OP = 'DELETE';
BEGIN
  IF NOT hard_delete THEN
    IF OLD.is_deleted OR NOT NEW.is_deleted THEN RETURN NEW; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.salesdetail WHERE transno=OLD.transno AND (hard_delete OR NOT is_deleted))
     OR EXISTS (SELECT 1 FROM public.payment WHERE transno=OLD.transno AND (hard_delete OR NOT is_deleted)) THEN
    RAISE EXCEPTION 'Cannot delete sale %: referencing items or payments exist.', OLD.transno USING ERRCODE='23503';
  END IF;
  IF hard_delete THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_prevent_sale_delete_with_children() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_prevent_sale_delete_with_children ON public.sales;
CREATE TRIGGER trg_prevent_sale_delete_with_children
BEFORE DELETE OR UPDATE OF is_deleted ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.fn_prevent_sale_delete_with_children();
