-- S4-DBA-02: aggregate receipts separately to avoid double-counting sale lines.
CREATE OR REPLACE VIEW public.vw_sales_payment_balance WITH (security_invoker=true) AS
WITH payments AS (
  SELECT transno, COUNT(*)::int AS payment_count,
    CASE WHEN COUNT(*) FILTER (WHERE amount IS NULL OR amount <= 0) > 0
         THEN NULL ELSE ROUND(SUM(amount),2) END AS total_paid
  FROM public.payment WHERE NOT is_deleted GROUP BY transno
), totals AS (
  SELECT s.*, COALESCE(p.payment_count,0) AS payment_count,
         CASE WHEN p.transno IS NULL THEN 0.00 ELSE p.total_paid END AS total_paid
  FROM public.vw_sales_totals s LEFT JOIN payments p USING (transno)
)
SELECT transno,custno,custname,salesdate,total_amount,total_paid,
       ROUND(total_amount-total_paid,2) AS balance_due,
       CASE WHEN total_amount IS NULL OR total_paid IS NULL THEN 'unavailable'
            WHEN total_paid > total_amount THEN 'overpaid'
            WHEN total_amount = 0 THEN 'unbilled'
            WHEN total_paid = 0 THEN 'unpaid'
            WHEN total_paid = total_amount THEN 'paid'
            ELSE 'partial' END AS payment_status,
       line_count, payment_count
FROM totals;
REVOKE ALL ON public.vw_sales_payment_balance FROM PUBLIC, anon, authenticated;
