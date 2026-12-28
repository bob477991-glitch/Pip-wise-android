
-- OBI PIPWISE DATABASE
-- Supabase PostgreSQL schema

create extension if not exists pgcrypto;

-- 1. USER PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user'
    check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. TRADING JOURNAL
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  direction text not null
    check (direction in ('BUY', 'SELL')),
  entry numeric not null check (entry > 0),
  stop_loss numeric not null check (stop_loss > 0),
  take_profit numeric not null check (take_profit > 0),
  outcome text not null default 'OPEN'
    check (outcome in ('OPEN', 'WIN', 'LOSS', 'BREAKEVEN')),
  notes text default '',
  created_at timestamptz not null default now()
);

create index if not exists trades_user_created_idx
on public.trades(user_id, created_at desc);

-- 3. KVB PAYMENT SUBMISSIONS
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null,
  amount_usd numeric not null default 2
    check (amount_usd > 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists payments_user_created_idx
on public.payments(user_id, created_at desc);

-- 4. ADMIN CHECK FUNCTION
-- Security-definer avoids recursive profile policies.

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 5. ENABLE ROW LEVEL SECURITY

alter table public.profiles enable row level security;
alter table public.trades enable row level security;
alter table public.payments enable row level security;

-- 6. PROFILE POLICIES

drop policy if exists "Users read own profile"
on public.profiles;

create policy "Users read own profile"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or public.is_admin()
);

-- 7. TRADE POLICIES

drop policy if exists "Users read own trades"
on public.trades;

create policy "Users read own trades"
on public.trades
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_admin()
);

drop policy if exists "Users insert own trades"
on public.trades;

create policy "Users insert own trades"
on public.trades
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Users update own trades"
on public.trades;

create policy "Users update own trades"
on public.trades
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users delete own trades"
on public.trades;

create policy "Users delete own trades"
on public.trades
for delete
to authenticated
using (user_id = (select auth.uid()));

-- 8. PAYMENT POLICIES

drop policy if exists "Users read own payments"
on public.payments;

create policy "Users read own payments"
on public.payments
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_admin()
);

drop policy if exists "Users submit own payments"
on public.payments;

create policy "Users submit own payments"
on public.payments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_at is null
  and reviewed_by is null
);

drop policy if exists "Admins review payments"
on public.payments;

create policy "Admins review payments"
on public.payments
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 9. AUTOMATIC PROFILE CREATION

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created
on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute procedure public.handle_new_user();

-- 10. TABLE PERMISSIONS

grant select on public.profiles to authenticated;

grant select, insert, update, delete
on public.trades to authenticated;

grant select, insert, update
on public.payments to authenticated;
