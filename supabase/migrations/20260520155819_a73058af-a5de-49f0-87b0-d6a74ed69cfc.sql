
-- Enums
create type public.app_role as enum ('super_admin', 'dispatcher');
create type public.account_status as enum ('active', 'suspended');
create type public.partner_status as enum ('approved', 'pending');
create type public.load_status as enum ('pending', 'in_transit', 'delivered', 'cancelled', 'paid');
create type public.invoice_status as enum ('pending', 'paid');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

-- has_role security definer
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

create or replace function public.is_super_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(_user_id, 'super_admin')
$$;

-- Carriers
create table public.carriers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mc_number text,
  dot_number text,
  contact_name text,
  contact_email text,
  contact_phone text,
  status public.partner_status not null default 'approved',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.carriers enable row level security;

-- Shippers
create table public.shippers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  contact_email text,
  contact_phone text,
  address text,
  status public.partner_status not null default 'approved',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.shippers enable row level security;

-- Drivers
create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  license_number text,
  carrier_id uuid references public.carriers(id) on delete set null,
  assigned_dispatcher_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active',
  created_at timestamptz not null default now()
);
alter table public.drivers enable row level security;
create index on public.drivers(assigned_dispatcher_id);

-- Loads
create table public.loads (
  id uuid primary key default gen_random_uuid(),
  load_number text not null,
  shipper_id uuid references public.shippers(id) on delete set null,
  carrier_id uuid references public.carriers(id) on delete set null,
  driver_id uuid references public.drivers(id) on delete set null,
  assigned_dispatcher_id uuid not null references auth.users(id) on delete cascade,
  customer_name text,
  origin text,
  destination text,
  pickup_date date,
  delivery_date date,
  status public.load_status not null default 'pending',
  gross_revenue numeric(12,2) not null default 0,
  carrier_pay numeric(12,2) not null default 0,
  other_expenses numeric(12,2) not null default 0,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.loads enable row level security;
create index on public.loads(assigned_dispatcher_id);
create index on public.loads(status);
create index on public.loads(created_at);

-- Invoices
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.loads(id) on delete cascade,
  assigned_dispatcher_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null default 0,
  status public.invoice_status not null default 'pending',
  issued_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.invoices enable row level security;
create index on public.invoices(assigned_dispatcher_id);

-- Activities
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  assigned_dispatcher_id uuid not null references auth.users(id) on delete cascade,
  load_id uuid references public.loads(id) on delete set null,
  type text not null,
  description text,
  created_at timestamptz not null default now()
);
alter table public.activities enable row level security;
create index on public.activities(assigned_dispatcher_id);

-- =============== RLS POLICIES ===============

-- profiles: everyone authenticated can read profiles (needed for dispatcher names in admin views); only admins update status; users update own basic fields
create policy "profiles_select_all_auth" on public.profiles
  for select to authenticated using (true);
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_super_admin(auth.uid()))
  with check (id = auth.uid() or public.is_super_admin(auth.uid()));
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.is_super_admin(auth.uid()));

-- user_roles: users can read their own roles; super admin can read/manage all
create policy "user_roles_select_own_or_admin" on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin(auth.uid()));
create policy "user_roles_admin_insert" on public.user_roles
  for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "user_roles_admin_update" on public.user_roles
  for update to authenticated using (public.is_super_admin(auth.uid()));
create policy "user_roles_admin_delete" on public.user_roles
  for delete to authenticated using (public.is_super_admin(auth.uid()));

-- carriers: dispatchers read approved; admin full
create policy "carriers_select" on public.carriers
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or status = 'approved');
create policy "carriers_admin_insert" on public.carriers
  for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "carriers_admin_update" on public.carriers
  for update to authenticated using (public.is_super_admin(auth.uid()));
create policy "carriers_admin_delete" on public.carriers
  for delete to authenticated using (public.is_super_admin(auth.uid()));

-- shippers: same pattern
create policy "shippers_select" on public.shippers
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or status = 'approved');
create policy "shippers_admin_insert" on public.shippers
  for insert to authenticated with check (public.is_super_admin(auth.uid()));
create policy "shippers_admin_update" on public.shippers
  for update to authenticated using (public.is_super_admin(auth.uid()));
create policy "shippers_admin_delete" on public.shippers
  for delete to authenticated using (public.is_super_admin(auth.uid()));

-- drivers
create policy "drivers_select" on public.drivers
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "drivers_insert" on public.drivers
  for insert to authenticated
  with check (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "drivers_update" on public.drivers
  for update to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "drivers_delete" on public.drivers
  for delete to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());

-- loads
create policy "loads_select" on public.loads
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "loads_insert" on public.loads
  for insert to authenticated
  with check (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "loads_update" on public.loads
  for update to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "loads_delete" on public.loads
  for delete to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());

-- invoices
create policy "invoices_select" on public.invoices
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "invoices_insert" on public.invoices
  for insert to authenticated
  with check (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "invoices_update" on public.invoices
  for update to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "invoices_delete" on public.invoices
  for delete to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());

-- activities
create policy "activities_select" on public.activities
  for select to authenticated
  using (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());
create policy "activities_insert" on public.activities
  for insert to authenticated
  with check (public.is_super_admin(auth.uid()) or assigned_dispatcher_id = auth.uid());

-- =============== SIGNUP TRIGGER ===============
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_count int;
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email);

  select count(*) into user_count from public.profiles;

  if user_count = 1 then
    insert into public.user_roles (user_id, role) values (new.id, 'super_admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'dispatcher');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
