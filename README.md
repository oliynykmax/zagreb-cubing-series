# Zagreb Cubing Series

Season standings and official stage results for Zagreb Cubing Series. [Live leaderboard](https://zagreb.oliinyk.dev/)

## Scoring

Each event at each stage has a benchmark. It is the best valid mark recorded by any competitor in any round of that event at that stage. For average or mean formats, use the competitor's best average or mean. For best-of formats, use the competitor's best single.

- For time or moves, award `100 × benchmark ÷ competitor mark`. A 50-second result against a 40-second benchmark earns 80 points.
- For Multi-Blind, award `100 × competitor points ÷ benchmark points`. Multi-Blind points are cubes solved minus cubes missed. Time still affects official WCA round placement.
- A missed event, DNF, or DNS with no valid mark earns zero. An event with no valid benchmark is excluded for everyone.
- The stage score is the mean of its event scores. The season score is the mean of the published stage scores, including zero for missed stages. Unpublished stages are excluded. Season scores are rounded to two decimal places. Equal displayed scores share a rank.

The formula is specific to this series. The official round results come from the World Cube Association. [WCA results](https://www.worldcubeassociation.org/results)

## Development

```sh
bun install --frozen-lockfile
bun run check
bun test
bun run dev
```

With the local Worker running, open `/status` to start the refresh alarm. The first refresh populates local KV within a few seconds. Then open `/` to view the leaderboard.

The production Worker checks WCA at 15 minutes past each hour UTC using a Cloudflare Durable Object alarm. It stores one complete season snapshot in KV and keeps the previous snapshot when a refresh fails. Run `bun run deploy` with Wrangler authenticated to the account that owns the `zagreb.oliinyk.dev` route and the KV namespace in `wrangler.jsonc`. Open `/status` on the first deployment to initialize the alarm and see when the next refresh will run.
