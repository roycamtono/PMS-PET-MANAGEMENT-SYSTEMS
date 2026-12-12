-- =====================================================================
-- WVAC database (Supabase / Postgres)
-- How to use: Supabase dashboard > SQL Editor > New query > paste this
-- whole file > Run. Run it once on a new, empty project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- TABLES
-- ---------------------------------------------------------------------

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  owner_id uuid not null references auth.users(id) on delete cascade,
  open_time time not null default '09:00',
  close_time time not null default '18:00',
  slot_minutes int not null default 30 check (slot_minutes between 10 and 120),
  member_price_year numeric(10,2) not null default 99,
  member_price_month numeric(10,2),
  trial_days int not null default 30 check (trial_days >= 0),
  member_benefits text not null default E'1 free consultation every year\n10% off vaccinations\nPriority booking and visit reminders\nYour pet''s health records in your pocket',
  created_at timestamptz not null default now()
);

-- Secret code staff type in to join a clinic (kept apart so pet owners can't read it)
create table public.clinic_join_codes (
  clinic_id uuid primary key references public.clinics(id) on delete cascade,
  code text not null unique
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  clinic_id uuid references public.clinics(id) on delete set null,
  staff_role text check (staff_role in ('admin', 'vet', 'nurse', 'reception')),
  stripe_customer_id text,
  created_at timestamptz not null default now()
);

-- Pet owner memberships of a clinic (trial, monthly, yearly, or added at the counter)
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('trial', 'monthly', 'yearly', 'manual')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  payment_ref text unique,
  created_at timestamptz not null default now()
);
create index memberships_owner_idx on public.memberships (owner_id, expires_at desc);
create index memberships_clinic_idx on public.memberships (clinic_id, expires_at desc);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  owner_name text,   -- for walk-in clients without the app
  owner_phone text,
  name text not null,
  species text not null default 'Dog',
  breed text,
  sex text,
  birth_date date,
  weight_kg numeric(6,2),
  notes text,
  created_at timestamptz not null default now()
);

-- Which clinics treat which pets
create table public.clinic_patients (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (clinic_id, pet_id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  vet_id uuid references public.profiles(id) on delete set null,
  starts_at timestamptz not null,
  duration_min int not null default 30,
  reason text not null default 'Check-up',
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show')),
  notes text,
  created_at timestamptz not null default now()
);
create index appointments_clinic_idx on public.appointments (clinic_id, starts_at);
create index appointments_owner_idx on public.appointments (owner_id, starts_at);

create table public.medical_records (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  vet_id uuid references public.profiles(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  visit_date date not null default current_date,
  weight_kg numeric(6,2),
  diagnosis text,
  treatment text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  vaccine text not null,
  given_on date not null default current_date,
  next_due date,
  batch_no text,
  created_at timestamptz not null default now()
);

-- Price list of services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null default 0,
  active boolean not null default true
);

-- Stock (medicine, vaccines, food, supplies)
create table public.products (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  category text not null default 'Medicine',
  unit text not null default 'pcs',
  quantity numeric(10,2) not null default 0,
  low_stock_at numeric(10,2) not null default 5,
  cost_price numeric(10,2) not null default 0,
  sell_price numeric(10,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence public.sale_number_seq;

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  number text not null default ('S' || lpad(nextval('public.sale_number_seq')::text, 6, '0')),
  pet_id uuid references public.pets(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  appointment_id uuid references public.appointments(id) on delete set null,
  customer_name text,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'void')),
  total numeric(10,2) not null default 0,
  payment_method text,
  payment_ref text,
  paid_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index sales_clinic_idx on public.sales (clinic_id, created_at desc);
create index sales_owner_idx on public.sales (owner_id, created_at desc);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  description text not null,
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit_price numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

-- Every change to stock is logged here; products.quantity follows automatically
create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  change numeric(10,2) not null,
  reason text not null check (reason in ('restock', 'used', 'adjust', 'sale', 'sale_undo')),
  sale_id uuid,
  note text,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index stock_moves_product_idx on public.stock_moves (product_id, created_at desc);

-- Staff punch in / punch out
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  staff_id uuid not null references public.profiles(id) on delete cascade,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  created_at timestamptz not null default now()
);
create index attendance_clinic_idx on public.attendance (clinic_id, clock_in desc);

-- ---------------------------------------------------------------------
-- HELPER FUNCTIONS (used by the security rules)
-- ---------------------------------------------------------------------

create or replace function public.my_clinic_id() returns uuid
language sql stable security definer set search_path = public as $$
  select clinic_id from public.profiles where id = auth.uid() and role = 'staff'
$$;

create or replace function public.is_pet_owner(p_pet uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pets where id = p_pet and owner_id = auth.uid())
$$;

create or replace function public.clinic_has_pet(p_pet uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.clinic_patients
    where pet_id = p_pet and clinic_id = public.my_clinic_id()
  )
$$;

create or replace function public.clinic_can_see_owner(p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_clinic_id() is not null and (
    exists (select 1 from public.memberships m
            where m.owner_id = p_owner and m.clinic_id = public.my_clinic_id())
    or exists (select 1 from public.pets p
               join public.clinic_patients cp on cp.pet_id = p.id
               where p.owner_id = p_owner and cp.clinic_id = public.my_clinic_id())
  )
$$;

create or replace function public.has_active_membership(p_clinic uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships
    where owner_id = auth.uid() and clinic_id = p_clinic and expires_at > now()
  )
$$;

create or replace function public.can_see_sale(p_sale uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.sales
    where id = p_sale and (clinic_id = public.my_clinic_id() or owner_id = auth.uid())
  )
$$;

create or replace function public.clinic_owns_sale(p_sale uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sales where id = p_sale and clinic_id = public.my_clinic_id())
$$;

-- ---------------------------------------------------------------------
-- SECURITY RULES (Row Level Security)
-- Pet owners only see their own pets, visits and bills.
-- Clinic staff only see their own clinic's data.
-- ---------------------------------------------------------------------

alter table public.clinics enable row level security;
alter table public.clinic_join_codes enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.pets enable row level security;
alter table public.clinic_patients enable row level security;
alter table public.appointments enable row level security;
alter table public.medical_records enable row level security;
alter table public.vaccinations enable row level security;
alter table public.services enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.attendance enable row level security;

-- clinics
create policy "clinics readable by signed-in users" on public.clinics
  for select to authenticated using (true);
create policy "clinic owner edits clinic" on public.clinics
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- join codes
create policy "staff see own join code" on public.clinic_join_codes
  for select to authenticated using (clinic_id = public.my_clinic_id());

-- profiles
create policy "see own, team and clients" on public.profiles
  for select to authenticated using (
    id = auth.uid()
    or (clinic_id is not null and clinic_id = public.my_clinic_id())
    or public.clinic_can_see_owner(id)
    or (role = 'staff' and clinic_id is not null and public.has_active_membership(clinic_id))
  );
create policy "edit own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- memberships (created by functions and the payment webhook only)
create policy "see own memberships or clinic's members" on public.memberships
  for select to authenticated using (owner_id = auth.uid() or clinic_id = public.my_clinic_id());

-- pets
create policy "owners and their clinics see pets" on public.pets
  for select to authenticated using (owner_id = auth.uid() or public.clinic_has_pet(id));
create policy "owners add pets" on public.pets
  for insert to authenticated with check (owner_id = auth.uid());
create policy "owners and clinics edit pets" on public.pets
  for update to authenticated using (owner_id = auth.uid() or public.clinic_has_pet(id));
create policy "owners delete pets" on public.pets
  for delete to authenticated using (owner_id = auth.uid());

-- clinic_patients
create policy "see clinic patient links" on public.clinic_patients
  for select to authenticated using (clinic_id = public.my_clinic_id() or public.is_pet_owner(pet_id));

-- appointments
create policy "see own or clinic appointments" on public.appointments
  for select to authenticated using (owner_id = auth.uid() or clinic_id = public.my_clinic_id());
create policy "members request, staff book" on public.appointments
  for insert to authenticated with check (
    (owner_id = auth.uid() and public.is_pet_owner(pet_id) and status = 'requested'
      and public.has_active_membership(clinic_id))
    or (clinic_id = public.my_clinic_id() and public.clinic_has_pet(pet_id))
  );
create policy "staff update appointments" on public.appointments
  for update to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());
create policy "staff delete appointments" on public.appointments
  for delete to authenticated using (clinic_id = public.my_clinic_id());

-- medical records
create policy "see records" on public.medical_records
  for select to authenticated using (clinic_id = public.my_clinic_id() or public.is_pet_owner(pet_id));
create policy "staff add records" on public.medical_records
  for insert to authenticated with check (clinic_id = public.my_clinic_id() and public.clinic_has_pet(pet_id));
create policy "staff edit records" on public.medical_records
  for update to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());
create policy "staff delete records" on public.medical_records
  for delete to authenticated using (clinic_id = public.my_clinic_id());

-- vaccinations
create policy "see vaccinations" on public.vaccinations
  for select to authenticated using (clinic_id = public.my_clinic_id() or public.is_pet_owner(pet_id));
create policy "staff add vaccinations" on public.vaccinations
  for insert to authenticated with check (clinic_id = public.my_clinic_id() and public.clinic_has_pet(pet_id));
create policy "staff edit vaccinations" on public.vaccinations
  for update to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());
create policy "staff delete vaccinations" on public.vaccinations
  for delete to authenticated using (clinic_id = public.my_clinic_id());

-- services (price list is public to signed-in users)
create policy "services readable" on public.services
  for select to authenticated using (true);
create policy "staff manage services" on public.services
  for all to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());

-- stock
create policy "staff manage products" on public.products
  for all to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());
create policy "staff see stock moves" on public.stock_moves
  for select to authenticated using (clinic_id = public.my_clinic_id());
create policy "staff add stock moves" on public.stock_moves
  for insert to authenticated with check (clinic_id = public.my_clinic_id());

-- sales
create policy "see own bills or clinic sales" on public.sales
  for select to authenticated using (clinic_id = public.my_clinic_id() or owner_id = auth.uid());
create policy "staff add sales" on public.sales
  for insert to authenticated with check (clinic_id = public.my_clinic_id());
create policy "staff edit sales" on public.sales
  for update to authenticated using (clinic_id = public.my_clinic_id()) with check (clinic_id = public.my_clinic_id());

create policy "see sale items" on public.sale_items
  for select to authenticated using (public.can_see_sale(sale_id));
create policy "staff add sale items" on public.sale_items
  for insert to authenticated with check (public.clinic_owns_sale(sale_id));
create policy "staff edit sale items" on public.sale_items
  for update to authenticated using (public.clinic_owns_sale(sale_id));
create policy "staff delete sale items" on public.sale_items
  for delete to authenticated using (public.clinic_owns_sale(sale_id));

-- attendance (written only by the punch() function)
create policy "staff see clinic attendance" on public.attendance
  for select to authenticated using (clinic_id = public.my_clinic_id());

-- Column locks: nobody can make themselves staff of another clinic, etc.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
revoke insert, update, delete on public.clinics from anon, authenticated;
grant update (name, address, phone, open_time, close_time, slot_minutes,
              member_price_year, member_price_month, trial_days, member_benefits)
  on public.clinics to authenticated;
revoke update on public.pets from anon, authenticated;
grant update (name, species, breed, sex, birth_date, weight_kg, notes, owner_name, owner_phone)
  on public.pets to authenticated;
revoke insert, update, delete on public.memberships, public.attendance,
  public.clinic_patients, public.clinic_join_codes from anon, authenticated;
revoke update, delete on public.stock_moves from anon, authenticated;

-- ---------------------------------------------------------------------
-- AUTOMATIC ACTIONS (triggers)
-- ---------------------------------------------------------------------

-- New sign-up -> profile row
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone',
    case when new.raw_user_meta_data ->> 'role' = 'staff' then 'staff' else 'owner' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Booking at a clinic -> the pet becomes that clinic's patient
create or replace function public.link_patient_from_appointment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.clinic_patients (clinic_id, pet_id) values (new.clinic_id, new.pet_id)
  on conflict do nothing;
  return null;
end $$;
create trigger appointments_link_patient after insert on public.appointments
  for each row execute function public.link_patient_from_appointment();

-- Joining a clinic -> all the member's pets become its patients
create or replace function public.link_patients_from_membership() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.clinic_patients (clinic_id, pet_id)
  select new.clinic_id, p.id from public.pets p where p.owner_id = new.owner_id
  on conflict do nothing;
  return null;
end $$;
create trigger memberships_link_patients after insert on public.memberships
  for each row execute function public.link_patients_from_membership();

-- New pet of a member -> patient of the member's clinics
create or replace function public.link_new_pet() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null then
    insert into public.clinic_patients (clinic_id, pet_id)
    select distinct m.clinic_id, new.id from public.memberships m
    where m.owner_id = new.owner_id and m.expires_at > now()
    on conflict do nothing;
  end if;
  return null;
end $$;
create trigger pets_link_new after insert on public.pets
  for each row execute function public.link_new_pet();

-- Sale for a pet -> the bill shows up for the pet's owner
create or replace function public.sales_set_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is null and new.pet_id is not null then
    select owner_id into new.owner_id from public.pets where id = new.pet_id;
  end if;
  return new;
end $$;
create trigger sales_set_owner before insert on public.sales
  for each row execute function public.sales_set_owner();

-- Stock move -> product quantity
create or replace function public.apply_stock_move() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.products set quantity = quantity + new.change where id = new.product_id;
  return null;
end $$;
create trigger stock_moves_apply after insert on public.stock_moves
  for each row execute function public.apply_stock_move();

-- Sale items -> stock goes down/up, sale total recalculated
create or replace function public.sale_items_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_sale uuid := coalesce(new.sale_id, old.sale_id);
  v_clinic uuid;
begin
  select clinic_id into v_clinic from public.sales where id = v_sale;
  if v_clinic is null then return null; end if;  -- whole sale was deleted

  if tg_op = 'INSERT' and new.product_id is not null then
    insert into public.stock_moves (clinic_id, product_id, change, reason, sale_id)
    values (v_clinic, new.product_id, -new.qty, 'sale', v_sale);
  elsif tg_op = 'DELETE' and old.product_id is not null then
    insert into public.stock_moves (clinic_id, product_id, change, reason, sale_id)
    values (v_clinic, old.product_id, old.qty, 'sale_undo', v_sale);
  elsif tg_op = 'UPDATE' and new.product_id is not null and new.qty <> old.qty then
    insert into public.stock_moves (clinic_id, product_id, change, reason, sale_id)
    values (v_clinic, new.product_id, old.qty - new.qty, 'adjust', v_sale);
  end if;

  update public.sales
  set total = coalesce((select sum(qty * unit_price) from public.sale_items where sale_id = v_sale), 0)
  where id = v_sale;
  return null;
end $$;
create trigger sale_items_changed after insert or update or delete on public.sale_items
  for each row execute function public.sale_items_changed();

-- Voiding a sale -> products go back into stock
create or replace function public.sales_voided() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'void' and old.status <> 'void' then
    insert into public.stock_moves (clinic_id, product_id, change, reason, sale_id)
    select new.clinic_id, product_id, qty, 'sale_undo', new.id
    from public.sale_items where sale_id = new.id and product_id is not null;
  end if;
  return null;
end $$;
create trigger sales_voided after update of status on public.sales
  for each row execute function public.sales_voided();

-- ---------------------------------------------------------------------
-- APP ACTIONS (called from the app with supabase.rpc)
-- ---------------------------------------------------------------------

-- Clinic owner creates the clinic; gets a 6-character join code for staff
create or replace function public.create_clinic(p_name text, p_address text, p_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and clinic_id is not null) then
    raise exception 'You already belong to a clinic';
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Clinic name is required'; end if;

  insert into public.clinics (name, address, phone, owner_id)
  values (trim(p_name), p_address, p_phone, auth.uid())
  returning id into v_id;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into public.clinic_join_codes (clinic_id, code) values (v_id, v_code);
      exit;
    exception when unique_violation then
      -- code taken, try another
    end;
  end loop;

  update public.profiles set role = 'staff', clinic_id = v_id, staff_role = 'admin' where id = auth.uid();

  insert into public.services (clinic_id, name, price) values
    (v_id, 'Consultation', 50), (v_id, 'Vaccination', 80), (v_id, 'Deworming', 30),
    (v_id, 'Grooming', 60), (v_id, 'Dental scaling', 250), (v_id, 'Surgery', 400);
  return v_id;
end $$;

-- Staff join with the code
create or replace function public.join_clinic(p_code text, p_staff_role text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_clinic uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select clinic_id into v_clinic from public.clinic_join_codes where code = upper(trim(p_code));
  if v_clinic is null then raise exception 'That join code is not valid'; end if;
  update public.profiles
  set role = 'staff', clinic_id = v_clinic,
      staff_role = case when p_staff_role in ('vet', 'nurse', 'reception') then p_staff_role else 'reception' end
  where id = auth.uid();
  return v_clinic;
end $$;

-- Pet owner starts the free trial at a clinic (once per clinic)
create or replace function public.owner_start_trial(p_clinic uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  v_days int;
  v_exp timestamptz;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select trial_days into v_days from public.clinics where id = p_clinic;
  if v_days is null then raise exception 'Clinic not found'; end if;
  if v_days = 0 then raise exception 'This clinic has no free trial'; end if;
  if exists (select 1 from public.memberships where owner_id = auth.uid() and clinic_id = p_clinic) then
    raise exception 'You have already used your free trial here';
  end if;
  v_exp := now() + make_interval(days => v_days);
  insert into public.memberships (clinic_id, owner_id, plan, expires_at)
  values (p_clinic, auth.uid(), 'trial', v_exp);
  return v_exp;
end $$;

-- Staff add/extend a membership paid at the counter (by the owner's sign-in email)
create or replace function public.clinic_add_member(p_email text, p_months int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  v_clinic uuid := public.my_clinic_id();
  v_owner uuid;
  v_from timestamptz;
  v_exp timestamptz;
begin
  if v_clinic is null then raise exception 'Clinic staff only'; end if;
  if p_months is null or p_months < 1 or p_months > 60 then raise exception 'Months must be 1 to 60'; end if;
  select id into v_owner from auth.users where lower(email) = lower(trim(p_email));
  if v_owner is null then raise exception 'No WVAC account uses that email yet'; end if;
  select greatest(coalesce(max(expires_at), now()), now()) into v_from
  from public.memberships where owner_id = v_owner and clinic_id = v_clinic;
  v_exp := v_from + make_interval(months => p_months);
  insert into public.memberships (clinic_id, owner_id, plan, starts_at, expires_at)
  values (v_clinic, v_owner, 'manual', now(), v_exp);
  return v_exp;
end $$;

-- Staff register a walk-in patient (owner may not use the app)
create or replace function public.clinic_add_patient(
  p_name text, p_species text, p_breed text, p_sex text, p_birth_date date,
  p_weight numeric, p_owner_name text, p_owner_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_clinic uuid := public.my_clinic_id();
  v_pet uuid;
begin
  if v_clinic is null then raise exception 'Clinic staff only'; end if;
  insert into public.pets (name, species, breed, sex, birth_date, weight_kg, owner_name, owner_phone)
  values (p_name, coalesce(p_species, 'Dog'), p_breed, p_sex, p_birth_date, p_weight, p_owner_name, p_owner_phone)
  returning id into v_pet;
  insert into public.clinic_patients (clinic_id, pet_id) values (v_clinic, v_pet);
  return v_pet;
end $$;

-- Pet owner cancels their own visit
create or replace function public.owner_cancel_appointment(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.appointments set status = 'cancelled'
  where id = p_id and owner_id = auth.uid() and status in ('requested', 'confirmed');
  if not found then raise exception 'This visit can no longer be cancelled in the app'; end if;
end $$;

-- Taken time slots (times only, no private details) for the booking screen
create or replace function public.clinic_busy_slots(p_clinic uuid, p_from timestamptz, p_to timestamptz)
returns setof timestamptz language sql stable security definer set search_path = public as $$
  select starts_at from public.appointments
  where clinic_id = p_clinic and starts_at >= p_from and starts_at < p_to
    and status not in ('cancelled', 'no_show')
$$;

-- Punch in / punch out with the server's clock (staff can't fake the time)
create or replace function public.punch()
returns text language plpgsql security definer set search_path = public as $$
declare
  v_clinic uuid := public.my_clinic_id();
  v_open uuid;
begin
  if v_clinic is null then raise exception 'Clinic staff only'; end if;
  select id into v_open from public.attendance
  where staff_id = auth.uid() and clock_out is null
  order by clock_in desc limit 1;
  if v_open is null then
    insert into public.attendance (clinic_id, staff_id) values (v_clinic, auth.uid());
    return 'in';
  end if;
  update public.attendance set clock_out = now() where id = v_open;
  return 'out';
end $$;

-- Delete my own account (required by Apple and Google). Pets stay with the clinic
-- as walk-in patients so medical history isn't lost.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_name text;
  v_phone text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.clinics where owner_id = auth.uid()) then
    raise exception 'You own a clinic. Contact WVAC support to close the clinic first.';
  end if;
  select full_name, phone into v_name, v_phone from public.profiles where id = auth.uid();
  update public.pets set owner_name = coalesce(owner_name, v_name), owner_phone = coalesce(owner_phone, v_phone)
  where owner_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

-- Only signed-in users may call the app actions
revoke execute on function
  public.create_clinic(text, text, text), public.join_clinic(text, text),
  public.owner_start_trial(uuid), public.clinic_add_member(text, int),
  public.clinic_add_patient(text, text, text, text, date, numeric, text, text),
  public.owner_cancel_appointment(uuid), public.clinic_busy_slots(uuid, timestamptz, timestamptz),
  public.punch(), public.delete_my_account()
from public, anon;
grant execute on function
  public.create_clinic(text, text, text), public.join_clinic(text, text),
  public.owner_start_trial(uuid), public.clinic_add_member(text, int),
  public.clinic_add_patient(text, text, text, text, date, numeric, text, text),
  public.owner_cancel_appointment(uuid), public.clinic_busy_slots(uuid, timestamptz, timestamptz),
  public.punch(), public.delete_my_account()
to authenticated;
