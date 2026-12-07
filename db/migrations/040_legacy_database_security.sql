-- Restrict legacy views and helpers to CyberHub's direct database backend.
-- No data updates, deletes, seed rows, or changes to existing function bodies.

ALTER VIEW public.vw_active_customers SET (security_invoker = true);
ALTER VIEW public.vw_active_products SET (security_invoker = true);
ALTER VIEW public.vw_current_product_prices SET (security_invoker = true);
ALTER VIEW public.vw_db_search_index_health SET (security_invoker = true);

REVOKE ALL ON TABLE public.vw_active_customers,
    public.vw_active_products,
    public.vw_current_product_prices,
    public.vw_db_search_index_health
FROM PUBLIC, anon, authenticated;

-- The existing helper bodies use unqualified public tables/functions.
-- Keep their lookup behavior; pg_catalog is first and pg_temp is last.
ALTER FUNCTION public.get_product_price_as_of(varchar, date) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.get_all_product_prices_as_of(date) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.check_customer_child_records(varchar) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.check_product_child_records(varchar, boolean) SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.prevent_customer_delete_with_children() SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.prevent_product_delete_with_children() SET search_path TO pg_catalog, public, pg_temp;
ALTER FUNCTION public.cyberhub_sale_lifecycle_stamp() SET search_path TO pg_catalog, public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.get_product_price_as_of(varchar, date),
    public.get_all_product_prices_as_of(date),
    public.check_customer_child_records(varchar),
    public.check_product_child_records(varchar, boolean),
    public.prevent_customer_delete_with_children(),
    public.prevent_product_delete_with_children(),
    public.cyberhub_sale_lifecycle_stamp()
FROM PUBLIC, anon, authenticated;

-- Supabase may provide this event-trigger function; plain PostgreSQL does not.
-- Restrict direct execution without altering the function or its event trigger.
DO $hardening$
BEGIN
    IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
        REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
    END IF;
END
$hardening$;
