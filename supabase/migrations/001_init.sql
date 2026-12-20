-- ============================================================================
-- NeatWash — Smart Laundry initial schema
-- Run in Supabase SQL editor or via `supabase db push`.
-- Tables: profiles, services, customers, orders, payments, audit_logs, chat_sessions
-- Security: RLS is enabled on every table. Public (anon) may only read ACTIVE
-- services; all operational data is admin-only and accessed server-side.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('admin', 'courier');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_category as enum ('kiloan', 'satuan', 'ekspres');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_unit as enum ('kg', 'pcs');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('COD', 'QRIS');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('unpaid', 'paid', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pending_confirmation',
    'pickup_scheduled',
    'picked_up',
    'weighed',
    'awaiting_payment',
    'in_process',
    'delivering',
    'completed',
    'cancelled'
  );
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- profiles (mirrors auth.users, holds role used by RLS)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  role public.user_role not null default 'courier',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.profiles is 'Application profile for each Supabase Auth user. role = admin grants dashboard + RLS access.';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Only signed-in users need is_admin() for RLS evaluation (anon has no admin policies).
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Auto-create a profile whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(
      coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
      120
    ),
    'courier'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Trigger functions are invoked by Postgres, not via RPC; remove API execute rights.
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- services
-- ----------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 240),
  category public.service_category not null default 'kiloan',
  price_per_unit integer not null check (price_per_unit between 1000 and 5000000),
  unit public.service_unit not null default 'kg',
  duration_hours integer not null default 48 check (duration_hours between 1 and 240),
  is_active boolean not null default true,
  is_popular boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists services_active_idx on public.services (is_active, price_per_unit);

drop trigger if exists services_set_updated_at on public.services;
create trigger services_set_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- customers
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  phone_number text not null unique check (phone_number ~ '^[0-9]{9,15}$'),
  address text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists customers_phone_idx on public.customers (phone_number);
create index if not exists customers_created_idx on public.customers (created_at desc);

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- orders
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique check (order_code ~ '^LND-[0-9]{6}-[0-9]{3,6}$'),
  customer_id uuid not null references public.customers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  pickup_address text not null check (char_length(pickup_address) between 5 and 500),
  pickup_schedule text not null,
  estimated_qty numeric(10, 2) not null check (estimated_qty > 0 and estimated_qty <= 500),
  actual_qty numeric(10, 2) check (actual_qty is null or (actual_qty > 0 and actual_qty <= 500)),
  total_amount integer not null check (total_amount >= 0),
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'unpaid',
  order_status public.order_status not null default 'pending_confirmation',
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (order_status);
create index if not exists orders_payment_idx on public.orders (payment_method, payment_status);
create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_service_idx on public.orders (service_id);

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- Keep order_code unique per month even under concurrent AI orders.
create or replace function public.generate_order_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  month_key text := to_char(timezone('Asia/Jakarta', now()), 'YYYYMM');
  prefix text := 'LND-' || month_key || '-';
  next_seq integer;
begin
  perform pg_advisory_xact_lock(hashtext(prefix));
  select coalesce(max(substring(order_code from length(prefix) + 1)::integer), 0) + 1
    into next_seq
    from public.orders
    where order_code like prefix || '%';
  return prefix || lpad(next_seq::text, 3, '0');
end;
$$;

revoke all on function public.generate_order_code() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- payments
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('midtrans', 'manual_cod')),
  reference_id text unique,
  qris_url text,
  qr_string text,
  amount integer not null check (amount > 0),
  status public.payment_status not null default 'unpaid',
  paid_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists payments_order_idx on public.payments (order_id);
create index if not exists payments_status_idx on public.payments (status);
create index if not exists payments_reference_idx on public.payments (reference_id);

-- ----------------------------------------------------------------------------
-- audit_logs
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text,
  action text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists audit_logs_order_idx on public.audit_logs (order_id, created_at desc);

create or replace function public.set_audit_actor_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.actor_name is null and new.actor_id is not null then
    select coalesce(full_name, 'Admin') into new.actor_name
      from public.profiles where id = new.actor_id;
  end if;
  if new.actor_name is null then
    new.actor_name := 'Sistem';
  end if;
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.set_audit_actor_name() from public, anon, authenticated;

drop trigger if exists audit_logs_actor_name on public.audit_logs;
create trigger audit_logs_actor_name
  before insert on public.audit_logs
  for each row execute function public.set_audit_actor_name();

-- ----------------------------------------------------------------------------
-- chat_sessions (AI WhatsApp conversation state)
-- ----------------------------------------------------------------------------
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  phone_number text not null,
  messages jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists chat_sessions_phone_idx on public.chat_sessions (phone_number, is_active);
create index if not exists chat_sessions_updated_idx on public.chat_sessions (updated_at desc);

drop trigger if exists chat_sessions_set_updated_at on public.chat_sessions;
create trigger chat_sessions_set_updated_at
  before update on public.chat_sessions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;
alter table public.chat_sessions enable row level security;

-- profiles: a user reads their own profile; admins read/manage all.
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- services: anyone (including anonymous visitors) may read ACTIVE services.
drop policy if exists "services_public_read_active" on public.services;
create policy "services_public_read_active"
  on public.services for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "services_admin_all" on public.services;
create policy "services_admin_all"
  on public.services for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Operational tables: admins only. No anon/public policies exist, so they are
-- denied by default. Server-side route handlers use the service-role key.
drop policy if exists "customers_admin_all" on public.customers;
create policy "customers_admin_all"
  on public.customers for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "orders_admin_all" on public.orders;
create policy "orders_admin_all"
  on public.orders for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "payments_admin_all" on public.payments;
create policy "payments_admin_all"
  on public.payments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "audit_logs_admin_all" on public.audit_logs;
create policy "audit_logs_admin_all"
  on public.audit_logs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "chat_sessions_admin_all" on public.chat_sessions;
create policy "chat_sessions_admin_all"
  on public.chat_sessions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Extra hardening: least-privilege table grants.
-- anon may only SELECT active services (RLS filters inactive rows); all
-- operational tables are inaccessible to anon at both grant and RLS level.
revoke all on public.services from anon;
grant select on public.services to anon;
revoke all on public.profiles from anon;
revoke all on public.customers from anon;
revoke all on public.orders from anon;
revoke all on public.payments from anon;
revoke all on public.audit_logs from anon;
revoke all on public.chat_sessions from anon;

-- Explicit grants so the RLS policies work regardless of project-level
-- "automatic API grants" settings. RLS still restricts every row to admins
-- (or the profile owner); no authenticated role gets access beyond policy.
grant usage on schema public to anon, authenticated, service_role;

revoke all on public.profiles from authenticated;
grant select, update on public.profiles to authenticated;

revoke all on public.services from authenticated;
grant select, insert, update, delete on public.services to authenticated;

revoke all on public.customers from authenticated;
grant select, insert, update, delete on public.customers to authenticated;

revoke all on public.orders from authenticated;
grant select, insert, update, delete on public.orders to authenticated;

revoke all on public.payments from authenticated;
grant select, insert, update, delete on public.payments to authenticated;

revoke all on public.audit_logs from authenticated;
grant select, insert, update, delete on public.audit_logs to authenticated;

revoke all on public.chat_sessions from authenticated;
grant select, insert, update, delete on public.chat_sessions to authenticated;

-- Server-side route handlers (service-role key) need full access and bypass RLS.
grant all on public.profiles, public.services, public.customers, public.orders,
  public.payments, public.audit_logs, public.chat_sessions to service_role;

-- ----------------------------------------------------------------------------
-- Realtime (optional): publish order + payment changes to authenticated admins.
-- RLS still applies to realtime subscriptions.
-- ----------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when others then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.payments;
exception when others then null; end $$;
