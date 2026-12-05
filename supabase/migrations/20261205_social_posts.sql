-- Instagram + Facebook posts (lib/meta/run.ts). Server-only: RLS on, no policies.
create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('ig', 'fb', 'igs')),
  kind text not null,
  dedupe_key text not null unique,
  caption text not null default '',
  link text,
  payload jsonb not null default '{}'::jsonb,
  slides int not null default 1,
  status text not null default 'preview' check (status in ('preview', 'queued', 'posted', 'failed', 'skipped')),
  attempts int not null default 0,
  error text,
  remote_id text,
  permalink text,
  created_at timestamptz not null default now(),
  posted_at timestamptz
);
create index if not exists social_posts_platform_created on public.social_posts (platform, created_at desc);
alter table public.social_posts enable row level security;

-- Off until Ahmed says ship: 'preview' builds posts without sending, 'live' sends them.
insert into public.app_settings (key, value) values ('meta_mode', 'off') on conflict (key) do nothing;
