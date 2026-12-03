-- Lab grade v3, ship step: the Stats Lab view (lab GPA leaderboards) moves to lab_score3 /
-- lab_letter3. Every game before 2026-12-03 gets exactly the same grade, so applying this
-- changes nothing that exists today; it only matters from the next game on.
-- Applied to production 2026-12-03 (verified: 0 of 26,914 past grades changed).
create or replace view public.v_player_games_adv as
 SELECT v.game_id, v.season_id, v.season_type, v.game_date, v.opponent_abbr, v.is_home, v.wl, v.team_pts, v.opp_pts,
    v.player_id, v.full_name, v.minutes, v.pts, v.reb, v.ast, v.stl, v.blk, v.tov, v.pf, v.fgm, v.fga, v.fg3m, v.fg3a,
    v.ftm, v.fta, v.oreb, v.dreb, v.plus_minus, v.game_score, v.ts_pct, v.usg_pct,
    t.fga AS tm_fga, t.fgm AS tm_fgm, t.oreb AS tm_oreb, s.tm_reb, t.poss AS tm_poss,
    (CASE WHEN v.pts >= 10 THEN 1 ELSE 0 END + CASE WHEN v.reb >= 10 THEN 1 ELSE 0 END + CASE WHEN v.ast >= 10 THEN 1 ELSE 0 END
      + CASE WHEN v.stl >= 10 THEN 1 ELSE 0 END + CASE WHEN v.blk >= 10 THEN 1 ELSE 0 END) AS tens,
    CASE WHEN COALESCE(v.minutes, 0::numeric) >= 8::numeric
      THEN grade_points(lab_letter3(lab_score3(v.game_score, v.minutes, v.plus_minus::numeric, v.pts::numeric, v.fga::numeric, v.fta::numeric, v.game_date), v.minutes, v.game_date))
      ELSE NULL::numeric END AS lab_pts,
    s.tm_dreb, s.opp_fga, s.opp_fg3a, s.opp_oreb, s.opp_dreb, s.opp_reb, s.opp_poss
   FROM v_player_games v
     JOIN v_team_games t ON t.game_id = v.game_id
     JOIN v_game_sides s ON s.game_id = v.game_id
  WHERE COALESCE(v.minutes, 0::numeric) > 0::numeric;
