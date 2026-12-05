-- Career leaders as a Raptor (regular season) for the launch posts. Read-only, whitelisted columns.
create or replace function public.social_leaders(p_col text, p_limit int default 5)
returns table(full_name text, total bigint, gp bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_col not in ('pts','reb','ast','fg3m','stl','blk','gp') then
    raise exception 'bad column';
  end if;
  return query execute format(
    'select full_name::text, %s::bigint as total, count(*)::bigint as gp
       from v_player_games where season_type = %L
      group by player_id, full_name order by 2 desc limit %s',
    case when p_col = 'gp' then 'count(*)' else 'sum(' || p_col || ')' end, 'Regular Season', greatest(1, least(p_limit, 20)));
end $$;
revoke all on function public.social_leaders(text, int) from public, anon, authenticated;
