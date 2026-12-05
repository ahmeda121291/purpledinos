-- Voices lane: national and Canadian hosts, analysts and shows whose Raptors takes are worth
-- a hand-posted quote post from @PurpleDinosTO (or an Instagram Remix, done by hand).
-- Stored apart from feed_posts on purpose: never shown on /feed, never reposted by the bot.
create table if not exists public.voice_posts (
  id text primary key,
  author_id text,
  handle text,
  text text,
  created_at timestamptz,
  metrics jsonb default '{}'::jsonb,
  media jsonb default '[]'::jsonb,
  has_video boolean default false,
  quoted_id text,
  fetched_at timestamptz default now(),
  hidden boolean default false
);
create index if not exists voice_posts_created on public.voice_posts (created_at desc);
alter table public.voice_posts enable row level security; -- server key only, no public policy

insert into public.app_settings (key, value) values ('voices_reads', '20') on conflict (key) do nothing;

-- syncAccounts resolves user ids and marks bad handles not_found on its next run.
insert into public.feed_accounts (handle, lane, weight, active) values
  ('stephenasmith', 'voices', 1, true),
  ('FirstTake', 'voices', 1, true),
  ('KendrickPerkins', 'voices', 1, true),
  ('NBAonTNT', 'voices', 1, true),
  ('ESPNNBA', 'voices', 1, true),
  ('ShannonSharpe', 'voices', 1, true),
  ('GilsArenaShow', 'voices', 1, true),
  ('RunItBackFDTV', 'voices', 1, true),
  ('BillSimmons', 'voices', 1, true),
  ('ZachLowe_NBA', 'voices', 1, true),
  ('KevinOConnorNBA', 'voices', 1, true),
  ('WindhorstESPN', 'voices', 1, true),
  ('BR_NBA', 'voices', 1, true),
  ('HoHighlights', 'voices', 1, true),
  ('ShamsCharania', 'voices', 1, true),
  ('michaelgrange', 'voices', 1, true),
  ('ekoreen', 'voices', 1, true)
on conflict (handle) do nothing;
