# Purple Dinos videos

Vertical Reels (1080x1920, 30 fps, H.264 + silent AAC track) for Instagram, Facebook and X, made with
[Remotion](https://www.remotion.dev) from our own data. Free under Remotion's license for teams of up to 3 people.

| Id | What | Length | Data |
|---|---|---|---|
| `final` | Final score, top 3 Lab grades, what decided it | 15 s | `data/final.json` (same shape as `postgameData()` in `web/lib/meta/build.ts`) |
| `raptordle` | One way to solve yesterday's Raptordle, then today's is live | 11 s | `data/raptordle.json` (never today's answer) |
| `race` | All-time franchise leaders, season by season since 1995 | 20 s | `data/race.json` (cumulative regular-season totals from `v_player_games`) |
| `quote` | A postgame quote from the coach or a current Raptor, credited to the speaker and the beat writer, with the box score number behind it | 10-18 s | `data/quote.json` (built by `web/lib/video/quote.ts`) |
| `pace` | Record Watch: a current Raptor's running total vs the man above him, game by game | 16 s | `data/pace.json` (`web/lib/video/charts.ts`) |
| `duel` | Two Raptors' careers, seven per-game numbers | 15 s | `data/duel.json` |
| `countdown` | Top five for one stat, #5 to #1 | 14 s | `data/countdown.json` |
| `trend` | The rotation, season vs last 10 games | 15 s | `data/trend.json` |
| `countup` | One franchise number ticking up, then the top five | 14 s | `data/countup.json` |

- `npm i`, then `npm run studio` to edit with a live preview.
- `node render.mjs [final raptordle race] [--props file.json]` writes `out/<id>.mp4`. Set `CHROME_PATH` to use an installed Chromium.
- GitHub Actions: **Render videos** runs every 10 minutes, renders whatever the site queued (`social_videos`) and uploads it to the `videos` release (kept 14 days). Run it by hand to render samples as a 7-day run artifact.
- Content stays inside Instagram's safe area (`SAFE` in `src/kit.tsx`): the app's buttons cover the top ~220 px and bottom ~330 px.

**Status:** live since Dec 5, 2026 (`app_settings.video_mode` and `quote_reel` = `live`). Posting is decided by `web/lib/meta/run.ts` and `web/lib/poster.ts`; see section 4.2 of the main README.
Rule: never put NBA, team or broadcast footage or player photos in these videos.
