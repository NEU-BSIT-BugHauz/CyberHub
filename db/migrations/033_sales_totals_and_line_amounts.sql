-- S4-DBA-01: Query/views for sales line amounts and sales totals

CREATE OR REPLACE VIEW vw_sales_line_amounts AS
SELECT
  sd.transno,
  sd.prodcode,
  p.description AS product_description,
  sd.quantity,
  sd.unitprice,
  ROUND((sd.quantity * sd.unitprice)::numeric, 2) AS line_amount
FROM saledetail sd
LEFT JOIN product p ON p.prodcode = sd.prodcode;

CREATE OR REPLACE VIEW vw_sales_totals AS
SELECT
  s.transno,
  s.custno,
  c.custname,
  s.salesdate,
  COUNT(sd.prodcode) AS line_count,
  COALESCE(SUM(sd.quantity), 0) AS total_quantity,
  COALESCE(SUM(ROUND((sd.quantity * sd.unitprice)::numeric, 2)), 0.00) AS total_amount
FROM sales s
LEFT JOIN customer c ON c.custno = s.custno
LEFT JOIN saledetail sd ON sd.transno = s.transno
GROUP BY s.transno, s.custno, c.custname, s.salesdate;
