-- Reproduce the existing customer portal schema without copying customer data.
-- The server uses its direct database connection; public API roles have no access.

CREATE TABLE IF NOT EXISTS public.customer_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  custno character varying(20) NOT NULL,
  email character varying(190) NOT NULL,
  password_hash character varying(255) NOT NULL,
  phone character varying(25),
  status character varying(20) DEFAULT 'active'::character varying NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT chk_customer_accounts_email_nonblank CHECK ((btrim((email)::text) <> ''::text)),
  CONSTRAINT customer_accounts_custno_fkey FOREIGN KEY (custno) REFERENCES customer(custno),
  CONSTRAINT customer_accounts_custno_key UNIQUE (custno),
  CONSTRAINT customer_accounts_pkey PRIMARY KEY (id),
  CONSTRAINT customer_accounts_status_check CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'blocked'::character varying])::text[]))),
  CONSTRAINT uq_customer_accounts_id_custno UNIQUE (id, custno)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_accounts_email_ci ON public.customer_accounts USING btree (lower(btrim((email)::text)));

CREATE TABLE IF NOT EXISTS public.customer_cart_items (
  customer_account_id bigint NOT NULL,
  prodcode character varying(6) NOT NULL,
  quantity integer NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT customer_cart_items_account_id_fkey FOREIGN KEY (customer_account_id) REFERENCES customer_accounts(id) ON DELETE CASCADE,
  CONSTRAINT customer_cart_items_pkey PRIMARY KEY (customer_account_id, prodcode),
  CONSTRAINT customer_cart_items_prodcode_fkey FOREIGN KEY (prodcode) REFERENCES product(prodcode),
  CONSTRAINT customer_cart_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 99)))
);


CREATE TABLE IF NOT EXISTS public.customer_orders (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  order_no character varying(24) NOT NULL,
  account_id bigint NOT NULL,
  custno character varying(20) NOT NULL,
  status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
  delivery_address character varying(500) NOT NULL,
  customer_note character varying(500),
  subtotal numeric(15,2) NOT NULL,
  currency_code character(3),
  checkout_key uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT customer_orders_delivery_address_check CHECK ((btrim((delivery_address)::text) <> ''::text)),
  CONSTRAINT customer_orders_order_no_key UNIQUE (order_no),
  CONSTRAINT customer_orders_pkey PRIMARY KEY (id),
  CONSTRAINT customer_orders_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'processing'::character varying, 'completed'::character varying, 'cancelled'::character varying])::text[]))),
  CONSTRAINT customer_orders_subtotal_check CHECK ((subtotal > (0)::numeric)),
  CONSTRAINT fk_customer_orders_account_customer FOREIGN KEY (account_id, custno) REFERENCES customer_accounts(id, custno),
  CONSTRAINT uq_customer_orders_idempotency UNIQUE (account_id, checkout_key)
);

CREATE INDEX IF NOT EXISTS idx_customer_orders_history ON public.customer_orders USING btree (account_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_customer_orders_status ON public.customer_orders USING btree (status, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.customer_order_items (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  order_id bigint NOT NULL,
  prodcode character varying(6) NOT NULL,
  product_description character varying(30) NOT NULL,
  unit character varying(3) NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric(10,2) NOT NULL,
  line_total numeric(15,2) NOT NULL,
  CONSTRAINT chk_customer_order_items_line_total CHECK ((line_total = ((quantity)::numeric * unit_price))),
  CONSTRAINT customer_order_items_line_total_check CHECK ((line_total > (0)::numeric)),
  CONSTRAINT customer_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES customer_orders(id),
  CONSTRAINT customer_order_items_pkey PRIMARY KEY (id),
  CONSTRAINT customer_order_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 99))),
  CONSTRAINT customer_order_items_unit_price_check CHECK ((unit_price > (0)::numeric)),
  CONSTRAINT uq_customer_order_items_product UNIQUE (order_id, prodcode)
);


CREATE TABLE IF NOT EXISTS public.customer_web_orders (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  customer_account_id bigint NOT NULL,
  custno character varying(20) NOT NULL,
  checkout_token uuid NOT NULL,
  status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
  total_amount numeric(14,2) NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT customer_web_orders_custno_fkey FOREIGN KEY (custno) REFERENCES customer(custno) ON DELETE RESTRICT,
  CONSTRAINT customer_web_orders_customer_account_id_fkey FOREIGN KEY (customer_account_id) REFERENCES customer_accounts(id) ON DELETE RESTRICT,
  CONSTRAINT customer_web_orders_pkey PRIMARY KEY (id),
  CONSTRAINT customer_web_orders_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'accepted'::character varying, 'fulfilled'::character varying, 'cancelled'::character varying])::text[]))),
  CONSTRAINT customer_web_orders_total_amount_check CHECK ((total_amount > (0)::numeric)),
  CONSTRAINT uq_customer_web_order_checkout UNIQUE (customer_account_id, checkout_token)
);

CREATE INDEX IF NOT EXISTS idx_customer_web_orders_account_created ON public.customer_web_orders USING btree (customer_account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.customer_web_order_items (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  order_id bigint NOT NULL,
  prodcode character varying(6) NOT NULL,
  description character varying(30),
  unit character varying(3),
  quantity integer NOT NULL,
  unit_price numeric(10,2) NOT NULL,
  line_total numeric(14,2) NOT NULL,
  CONSTRAINT customer_web_order_items_line_total_check CHECK ((line_total > (0)::numeric)),
  CONSTRAINT customer_web_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES customer_web_orders(id) ON DELETE CASCADE,
  CONSTRAINT customer_web_order_items_order_id_prodcode_key UNIQUE (order_id, prodcode),
  CONSTRAINT customer_web_order_items_pkey PRIMARY KEY (id),
  CONSTRAINT customer_web_order_items_prodcode_fkey FOREIGN KEY (prodcode) REFERENCES product(prodcode) ON DELETE RESTRICT,
  CONSTRAINT customer_web_order_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 99))),
  CONSTRAINT customer_web_order_items_unit_price_check CHECK ((unit_price > (0)::numeric))
);


-- Existing deployments may have orders created before delivery addresses were saved.
-- Preserve those rows as NULL; the checkout route requires a 10–500 character address
-- for all new orders. Do not invent or backfill addresses.
ALTER TABLE public.customer_web_orders
  ADD COLUMN IF NOT EXISTS delivery_address varchar(500);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.customer_web_orders'::regclass AND conname = 'chk_customer_web_orders_delivery_address') THEN
    ALTER TABLE public.customer_web_orders ADD CONSTRAINT chk_customer_web_orders_delivery_address
      CHECK (delivery_address IS NULL OR char_length(btrim(delivery_address)) BETWEEN 10 AND 500) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_web_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_web_order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_accounts,
  public.customer_cart_items,
  public.customer_orders,
  public.customer_order_items,
  public.customer_web_orders,
  public.customer_web_order_items FROM PUBLIC, anon, authenticated;
