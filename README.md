# Zagreb Cubing Series

All-time and annual standings and official stage results for Zagreb Cubing Series. [Live leaderboard](https://zagreb.oliinyk.dev/)

Open `/` for all-time standings or `/?year=2026` for one year. The year filter lists every year in the snapshot, including upcoming stages with pending results. Stage URLs include the year, as in `/stages/2027/i` and `/stages/2027/i/fto`. Original links such as `/stages/i/555` still open the 2026 results.

## Scoring

Each event at each stage has a benchmark. It is the best valid mark recorded by any competitor in any round of that event at that stage. For average or mean formats, use the competitor's best average or mean. For best-of formats, use the competitor's best single.

- For time or moves, award `100 × benchmark ÷ competitor mark`. A 50-second result against a 40-second benchmark earns 80 points.
- For Multi-Blind, award `100 × competitor points ÷ benchmark points`. Multi-Blind points are cubes solved minus cubes missed. Time still affects official WCA round placement.
- A missed event, DNF, or DNS with no valid mark earns zero. An event with no valid benchmark is excluded for everyone.
- The stage score is the mean of its event scores. The standings average published stage scores equally and include zero for missed stages. The year filter limits that average to stages in the selected year. Pending stages are excluded. Scores are rounded to two decimal places. Equal displayed scores share a rank.

The formula is specific to this series. The official round results come from the World Cube Association. [WCA results](https://www.worldcubeassociation.org/results)

## Development

```sh
bun install --frozen-lockfile
bun run check
bun test
bun run dev
```

With the local Worker running, open `/status` to start the refresh alarm. The first refresh populates local KV within a few seconds. Then open `/` to view the leaderboard.

The production Worker checks WCA at 15 minutes past each hour UTC using a Cloudflare Durable Object alarm. It discovers stages through the WCA competition search and stores the results and precomputed standings in one KV snapshot at `series:v2`. Page requests read that key. The refresh retains prior published stage results when WCA omits a stage or returns empty results, and it keeps the whole previous snapshot if a fetch fails.

To migrate an existing deployment, import `fetchSeries(previous?)` from `src/results.ts`, pass the parsed `season:2026` snapshot if available, and write the returned JSON to `series:v2` before deploying. The existing Durable Object still uses the name `season:2026` so its scheduled alarm continues.

Run `bun run deploy` with Wrangler authenticated to the account that owns the `zagreb.oliinyk.dev` route and the KV namespace in `wrangler.jsonc`. Open `/status` on the first deployment to initialize the alarm and see when the next refresh will run.
