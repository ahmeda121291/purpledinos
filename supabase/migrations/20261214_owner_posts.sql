-- The owner's own Raptors posts from his personal X (@ahmedawad), shown on the site as
-- "From Ahmed" with a follow link. Read only: nothing ever posts, replies, likes or reposts
-- from or as that account, and the bot never reposts these (they are not in feed_posts).
create table if not exists public.owner_posts (
  id text primary key,
  text text,
  created_at timestamptz,
  metrics jsonb default '{}'::jsonb,
  media jsonb default '[]'::jsonb,
  fetched_at timestamptz default now(),
  hidden boolean default false
);
create index if not exists owner_posts_created on public.owner_posts (created_at desc);
alter table public.owner_posts enable row level security; -- server key only, no public policy

insert into public.app_settings (key, value) values ('owner_reads', '20') on conflict (key) do nothing;
