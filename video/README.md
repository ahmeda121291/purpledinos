# Purple Dinos videos

Vertical Reels (1080x1920, 30 fps, H.264 + silent AAC track) for Instagram, Facebook and X, made with
[Remotion](https://www.remotion.dev) from our own data. Free under Remotion's license for teams of up to 3 people.

| Id | What | Length | Data |
|---|---|---|---|
| `final` | Final score, top 3 Lab grades, what decided it | 15 s | `data/final.json` (same shape as `postgameData()` in `web/lib/meta/build.ts`) |
| `raptordle` | One way to solve yesterday's Raptordle, then today's is live | 11 s | `data/raptordle.json` (never today's answer) |
| `race` | All-time franchise leaders, season by season since 1995 | 20 s | `data/race.json` (cumulative regular-season totals from `v_player_games`) |

- `npm i`, then `npm run studio` to edit with a live preview.
- `node render.mjs [final raptordle race] [--props file.json]` writes `out/<id>.mp4`. Set `CHROME_PATH` to use an installed Chromium.
- GitHub Actions: **Render videos** (manual) renders and keeps the MP4s as a run artifact for 7 days.
- Content stays inside Instagram's safe area (`SAFE` in `src/kit.tsx`): the app's buttons cover the top ~220 px and bottom ~330 px.

**Status:** preview only. Nothing posts yet. Wiring into the Meta and X posting code waits for the owner's go.
Rule: never put NBA, team or broadcast footage or player photos in these videos.
