-- Run only against an isolated database after migrations 040 and 045.
BEGIN;

DO $test$
DECLARE
    view_name text;
    fn regprocedure;
    role_name text;
    n integer;
BEGIN
    FOREACH view_name IN ARRAY ARRAY['vw_active_customers', 'vw_active_products',
        'vw_current_product_prices', 'vw_db_search_index_health']
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_class WHERE oid = format('public.%I', view_name)::regclass
              AND 'security_invoker=true' = ANY(reloptions)
        ) THEN
            RAISE EXCEPTION 'View % is not security invoker', view_name;
        END IF;
        FOREACH role_name IN ARRAY ARRAY['anon','authenticated']
        LOOP
            IF has_table_privilege(role_name, format('public.%I', view_name), 'SELECT')
                OR has_any_column_privilege(role_name, format('public.%I', view_name), 'SELECT') THEN
                RAISE EXCEPTION 'Role % can read %', role_name, view_name;
            END IF;
        END LOOP;
    END LOOP;

    FOREACH fn IN ARRAY ARRAY[
        'public.get_product_price_as_of(varchar,date)'::regprocedure,
        'public.get_all_product_prices_as_of(date)'::regprocedure,
        'public.check_customer_child_records(varchar)'::regprocedure,
        'public.check_product_child_records(varchar,boolean)'::regprocedure,
        'public.prevent_customer_delete_with_children()'::regprocedure,
        'public.prevent_product_delete_with_children()'::regprocedure,
        'public.cyberhub_sale_lifecycle_stamp()'::regprocedure
    ]
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = fn
            AND 'search_path=pg_catalog, public, pg_temp' = ANY(proconfig)) THEN
            RAISE EXCEPTION 'Function % search_path is not pinned', fn;
        END IF;
        IF has_function_privilege('anon', fn, 'EXECUTE')
            OR has_function_privilege('authenticated', fn, 'EXECUTE') THEN
            RAISE EXCEPTION 'Public API roles can execute %', fn;
        END IF;
    END LOOP;

    fn := to_regprocedure('public.rls_auto_enable()');
    IF fn IS NOT NULL AND (has_function_privilege('anon', fn, 'EXECUTE')
        OR has_function_privilege('authenticated', fn, 'EXECUTE')) THEN
        RAISE EXCEPTION 'Public API roles can execute the RLS event trigger function';
    END IF;

    -- Owner/backend access still works, including effective-date lookup and
    -- the hard-delete restriction for products.
    INSERT INTO public.customer(custno,custname,payterm)
        VALUES ('SEC-TEST','Security Test','COD');
    INSERT INTO public.product(prodcode,description,unit)
        VALUES ('SEC001','Security Test Product','pc');
    INSERT INTO public.pricehist(prodcode,effdate,unitprice)
        VALUES ('SEC001','2025-01-01',123.45);

    SELECT count(*) INTO n FROM public.vw_active_customers WHERE custno='SEC-TEST';
    IF n <> 1 THEN RAISE EXCEPTION 'Backend customer view regression'; END IF;
    SELECT count(*) INTO n FROM public.vw_active_products WHERE prodcode='SEC001';
    IF n <> 1 THEN RAISE EXCEPTION 'Backend product view regression'; END IF;
    SELECT count(*) INTO n FROM public.vw_current_product_prices
        WHERE prodcode='SEC001' AND unitprice=123.45;
    IF n <> 1 OR public.get_product_price_as_of('SEC001','2025-01-01') <> 123.45 THEN
        RAISE EXCEPTION 'Backend product price regression';
    END IF;
    PERFORM 1 FROM public.vw_db_search_index_health LIMIT 1;
    PERFORM 1 FROM public.check_customer_child_records('SEC-TEST');
    IF NOT EXISTS (SELECT 1 FROM public.check_product_child_records('SEC001',true)
        WHERE child_table='pricehist' AND record_count=1) THEN
        RAISE EXCEPTION 'Product child-record lookup regression';
    END IF;
    BEGIN
        DELETE FROM public.product WHERE prodcode='SEC001';
        RAISE EXCEPTION 'Product hard-delete protection failed';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        IF SQLERRM NOT LIKE 'Hard delete/truncate is disabled for product.%' THEN
            RAISE;
        END IF;
    END;
END
$test$;

ROLLBACK;
