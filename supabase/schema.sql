-- ============================================================================
-- Budget app — Supabase schema (multi-user, isolated per user)
-- Run this once in your Supabase project: SQL Editor → paste → Run.
--
-- Mirrors the local SQLite tables, adds a `user_id`, enforces per-user isolation
-- with Row-Level Security, and keeps last-write-wins via an `updated_at` trigger.
-- Money is integer cents; timestamps are epoch milliseconds (bigint); spend
-- dates are 'YYYY-MM-DD' text — same as the app.
-- ============================================================================

-- Last-write-wins: never let an older update overwrite a newer row.
create or replace function public.lww_guard()
returns trigger language plpgsql as $$
begin
  if new.updated_at < old.updated_at then
    return old; -- keep the newer existing row
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  icon        text,
  color       text,
  sort_order  integer not null default 0,
  is_default  integer not null default 0,
  is_archived integer not null default 0,
  created_at  bigint not null,
  updated_at  bigint not null,
  deleted_at  bigint
);

-- ---------------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------------
create table if not exists public.transactions (
  id                text primary key,
  user_id           uuid not null references auth.users(id) on delete cascade,
  amount            bigint not null,
  type              text not null,
  category_id       text,
  date              text not null,
  note              text,
  source            text not null,
  recurring_rule_id text,
  created_at        bigint not null,
  updated_at        bigint not null,
  deleted_at        bigint
);

-- ---------------------------------------------------------------------------
-- category_budgets (id = category id, so it's stable across devices)
-- ---------------------------------------------------------------------------
create table if not exists public.category_budgets (
  id              text primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  category_id     text not null,
  self_set_amount bigint,
  override_amount bigint,
  created_at      bigint not null,
  updated_at      bigint not null,
  unique (user_id, category_id)
);

-- ---------------------------------------------------------------------------
-- recurring_rules
-- ---------------------------------------------------------------------------
create table if not exists public.recurring_rules (
  id                 text primary key,
  user_id            uuid not null references auth.users(id) on delete cascade,
  label              text not null,
  category_id        text,
  expected_amount    bigint not null,
  cadence            text not null,
  next_expected_date text,
  status             text not null,
  confidence         double precision,
  created_at         bigint not null,
  updated_at         bigint not null,
  deleted_at         bigint
);

-- ---------------------------------------------------------------------------
-- settings (one row per user, keyed by user_id)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  user_id             uuid primary key references auth.users(id) on delete cascade,
  budget_mode         text not null,
  suggestion_tightness text not null,
  budget_period       text not null,
  currency            text not null,
  onboarded_at        bigint not null,
  created_at          bigint not null,
  updated_at          bigint not null
);

-- ---------------------------------------------------------------------------
-- Row-Level Security + last-write-wins triggers for every table
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['categories','transactions','category_budgets','recurring_rules','settings']
  loop
    execute format('alter table public.%I enable row level security;', t);

    execute format($p$
      create policy %1$s_select on public.%1$I for select using (user_id = auth.uid());
    $p$, t);
    execute format($p$
      create policy %1$s_insert on public.%1$I for insert with check (user_id = auth.uid());
    $p$, t);
    execute format($p$
      create policy %1$s_update on public.%1$I for update using (user_id = auth.uid()) with check (user_id = auth.uid());
    $p$, t);
    execute format($p$
      create policy %1$s_delete on public.%1$I for delete using (user_id = auth.uid());
    $p$, t);

    execute format('create trigger %1$s_lww before update on public.%1$I for each row execute function public.lww_guard();', t);
  end loop;
end $$;
