-- Run against an isolated, freshly migrated test database only.
-- Test rows roll back even on success.
BEGIN;

DO $test$
DECLARE
  account bigint;
  order_id bigint;
  attempt_token uuid := 'ec15f250-4382-43c0-9a8e-90f174d3a001';
  other_token uuid := 'ec15f250-4382-43c0-9a8e-90f174d3a002';
  n bigint;
BEGIN
  INSERT INTO public.department(deptcode,deptname) VALUES ('ZZR','Test Department');
  INSERT INTO public.job(jobcode,jobdesc) VALUES ('ZZR1','Test Position');
  UPDATE public.department SET deptname='Updated Department' WHERE deptcode='ZZR';
  UPDATE public.job SET is_deleted=TRUE, deleted_at=NOW() WHERE jobcode='ZZR1';

  IF NOT EXISTS (SELECT 1 FROM public.fn_query_audit_logs(p_table_name=>'department',p_action=>'INSERT') WHERE record_id='ZZR')
    OR NOT EXISTS (SELECT 1 FROM public.fn_query_audit_logs(p_table_name=>'department',p_action=>'UPDATE') WHERE record_id='ZZR')
    OR NOT EXISTS (SELECT 1 FROM public.fn_query_audit_logs(p_table_name=>'job',p_action=>'INSERT') WHERE record_id='ZZR1')
    OR NOT EXISTS (SELECT 1 FROM public.fn_query_audit_logs(p_table_name=>'job',p_action=>'UPDATE') WHERE record_id='ZZR1') THEN
    RAISE EXCEPTION 'HR record ID audit regression';
  END IF;

  INSERT INTO public.customer(custno,custname,payterm) VALUES ('ZZR-CUST','Portal Test','COD'),('ZZR-OTHER','Other Test','COD');
  INSERT INTO public.product(prodcode,description,unit) VALUES ('ZZR001','Portal Test Product','pc');
  INSERT INTO public.pricehist(prodcode,effdate,unitprice) VALUES ('ZZR001','2025-01-01',100);
  INSERT INTO public.customer_accounts(custno,email,password_hash)
    VALUES ('ZZR-CUST','portal-test@example.invalid','test-only-placeholder') RETURNING id INTO account;

  BEGIN
    INSERT INTO public.customer_accounts(custno,email,password_hash)
      VALUES ('ZZR-OTHER',' PORTAL-TEST@example.invalid ','test-only-placeholder');
    RAISE EXCEPTION 'Case-insensitive duplicate email accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  INSERT INTO public.customer_cart_items(customer_account_id,prodcode,quantity) VALUES (account,'ZZR001',2);
  BEGIN
    UPDATE public.customer_cart_items SET quantity=100 WHERE customer_account_id=account;
    RAISE EXCEPTION 'Invalid cart quantity accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  INSERT INTO public.customer_web_orders(customer_account_id,custno,checkout_token,total_amount,delivery_address)
    VALUES (account,'ZZR-CUST',attempt_token,200,'Test delivery address') RETURNING id INTO order_id;
  INSERT INTO public.customer_web_order_items(order_id,prodcode,description,unit,quantity,unit_price,line_total)
    VALUES (order_id,'ZZR001','Portal Test Product','pc',2,100,200);
  DELETE FROM public.customer_cart_items WHERE customer_account_id=account;

  IF NOT EXISTS (SELECT 1 FROM public.customer_web_orders w
    WHERE w.id=order_id AND w.total_amount=200 AND w.delivery_address='Test delivery address') THEN
    RAISE EXCEPTION 'Checkout total or address missing';
  END IF;
  IF EXISTS (SELECT 1 FROM public.customer_cart_items WHERE customer_account_id=account) THEN
    RAISE EXCEPTION 'Cart not cleared';
  END IF;

  BEGIN
    INSERT INTO public.customer_web_orders(customer_account_id,custno,checkout_token,total_amount,delivery_address)
      VALUES (account,'ZZR-CUST',attempt_token,200,'Test delivery address');
    RAISE EXCEPTION 'Duplicate checkout token accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.customer_web_orders(customer_account_id,custno,checkout_token,total_amount,delivery_address)
      VALUES (account,'ZZR-CUST',other_token,200,'short');
    RAISE EXCEPTION 'Invalid delivery address accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace ns ON ns.oid=c.relnamespace
    WHERE ns.nspname='public' AND c.relname IN ('customer_accounts','customer_cart_items','customer_orders',
      'customer_order_items','customer_web_orders','customer_web_order_items') AND c.relrowsecurity
      AND NOT has_table_privilege('anon',c.oid,'SELECT') AND NOT has_table_privilege('authenticated',c.oid,'SELECT');
  IF n<>6 THEN RAISE EXCEPTION 'Portal tables not protected'; END IF;
END
$test$;
ROLLBACK;
