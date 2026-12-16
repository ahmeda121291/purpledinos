-- Ahmed's personal X joins the writers lane like any other Raptors account (owner's ask, Dec 16 2026):
-- same Raptors filter, same /feed placement, same scoring. Read only: nothing posts or replies as @ahmedawad.
-- syncAccounts fills user_id, name and avatar on the next feed run.
insert into public.feed_accounts (handle, lane, weight, active) values ('ahmedawad', 'writers', 1, true)
on conflict (handle) do update set lane = 'writers', weight = 1, active = true;
