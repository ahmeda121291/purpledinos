-- Raptors Higher or Lower: one row per daily run. Counts once per browser per day. Free play isn't saved.
create table if not exists public.hl_runs (
  id bigserial primary key,
  day date not null,
  client text not null,
  streak smallint not null check (streak >= 0 and streak <= 250),
  created_at timestamptz not null default now()
);
create unique index if not exists hl_runs_once on public.hl_runs (day, client);
alter table public.hl_runs enable row level security;
