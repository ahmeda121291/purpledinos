-- Beat the '19 Champs: one row per finished run. Daily runs count once per browser per day.
create table if not exists public.champs_runs (
  id bigserial primary key,
  code text not null,
  seed text not null,
  day date,
  daily boolean not null default false,
  client text not null,
  won boolean not null,
  wins smallint not null,
  losses smallint not null,
  player_ids bigint[] not null,
  seasons text[] not null,
  created_at timestamptz not null default now()
);
create unique index if not exists champs_runs_daily_once on public.champs_runs (day, client) where daily;
create index if not exists champs_runs_day on public.champs_runs (day) where daily;
alter table public.champs_runs enable row level security;
