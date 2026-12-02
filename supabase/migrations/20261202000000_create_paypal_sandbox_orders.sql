create table if not exists public.paypal_sandbox_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  paypal_order_id text not null unique,
  paypal_capture_request_id uuid not null default gen_random_uuid(),
  paypal_capture_id text unique,
  product_id uuid not null,
  product_name text not null,
  quantity integer not null default 1 check (quantity = 1),
  unit_price_bob numeric(12, 2) not null check (unit_price_bob >= 0),
  exchange_rate numeric(18, 8) not null check (exchange_rate > 0),
  amount_usd numeric(12, 2) not null check (amount_usd >= 0.01),
  currency_code text not null default 'USD' check (currency_code = 'USD'),
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'cancelled')),
  payer_name text,
  payer_email text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists paypal_sandbox_orders_product_created_at_idx
  on public.paypal_sandbox_orders (product_id, created_at desc);

alter table public.paypal_sandbox_orders enable row level security;
revoke all on public.paypal_sandbox_orders from anon, authenticated;
grant all on public.paypal_sandbox_orders to service_role;

comment on table public.paypal_sandbox_orders is
  'Isolated PayPal Sandbox simulation records. This table never changes product stock.';
