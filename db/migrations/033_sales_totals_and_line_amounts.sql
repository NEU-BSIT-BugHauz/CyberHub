-- S4-DBA-01: active sale lines, with exact snapshot prices.
CREATE OR REPLACE VIEW public.vw_sales_line_amounts WITH (security_invoker=true) AS
SELECT d.transno, d.prodcode, p.description AS product_description,
       d.quantity, d.unitprice,
       CASE WHEN d.quantity >= 0 AND d.unitprice > 0
            THEN ROUND(d.quantity * d.unitprice, 2) END AS line_amount
FROM public.salesdetail d
JOIN public.sales s ON s.transno = d.transno AND NOT s.is_deleted
LEFT JOIN public.product p ON p.prodcode = d.prodcode
WHERE NOT d.is_deleted;

CREATE OR REPLACE VIEW public.vw_sales_totals WITH (security_invoker=true) AS
SELECT s.transno, s.custno, c.custname, s.salesdate,
       COUNT(d.prodcode)::int AS line_count,
       COALESCE(SUM(d.quantity), 0) AS total_quantity,
       CASE WHEN COUNT(d.prodcode) = 0 THEN 0.00
            WHEN COUNT(d.line_amount) <> COUNT(d.prodcode) THEN NULL
            ELSE ROUND(SUM(d.line_amount), 2) END AS total_amount
FROM public.sales s
LEFT JOIN public.customer c ON c.custno = s.custno
LEFT JOIN public.vw_sales_line_amounts d ON d.transno = s.transno
WHERE NOT s.is_deleted
GROUP BY s.transno, s.custno, c.custname, s.salesdate;

REVOKE ALL ON public.vw_sales_line_amounts, public.vw_sales_totals FROM PUBLIC, anon, authenticated;
