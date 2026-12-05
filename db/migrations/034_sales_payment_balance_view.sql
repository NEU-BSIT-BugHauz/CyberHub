-- S4-DBA-02: Payment balance view per sales transaction

CREATE OR REPLACE VIEW vw_sales_payment_balance AS
WITH line_totals AS (
  SELECT
    transno,
    COALESCE(SUM(ROUND((quantity * unitprice)::numeric, 2)), 0.00) AS total_amount
  FROM saledetail
  GROUP BY transno
),
payment_totals AS (
  SELECT
    transno,
    COALESCE(SUM(amount), 0.00) AS total_paid
  FROM payment
  GROUP BY transno
)
SELECT
  s.transno,
  s.custno,
  c.custname,
  s.salesdate,
  COALESCE(lt.total_amount, 0.00) AS total_amount,
  COALESCE(pt.total_paid, 0.00) AS total_paid,
  ROUND((COALESCE(lt.total_amount, 0.00) - COALESCE(pt.total_paid, 0.00))::numeric, 2) AS balance_due,
  CASE
    WHEN COALESCE(pt.total_paid, 0.00) <= 0 THEN 'UNPAID'
    WHEN COALESCE(pt.total_paid, 0.00) < COALESCE(lt.total_amount, 0.00) THEN 'PARTIAL'
    ELSE 'PAID'
  END AS payment_status
FROM sales s
LEFT JOIN customer c ON c.custno = s.custno
LEFT JOIN line_totals lt ON lt.transno = s.transno
LEFT JOIN payment_totals pt ON pt.transno = s.transno;
