-- One row per Claude API call: tokens and cost in USD, for the stats hub's Financial tab.
create table if not exists public.ai_usage (
  id bigserial primary key,
  at timestamptz not null default now(),
  feature text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  cost numeric(10, 6) not null default 0
);
create index if not exists ai_usage_at on public.ai_usage (at desc);
alter table public.ai_usage enable row level security;
