import { SEASON_KEY } from "./results";
import type { SnapshotEnv } from "./refresh";
import { overview, page, stageResults } from "./view";

export { SeasonRefresh } from "./refresh";

type Env = SnapshotEnv & {
  REFRESH: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(url: string): Promise<Response> };
  };
};

const RESPONSE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const html = (body: string, status = 200) =>
      new Response(request.method === "HEAD" ? null : body, { status, headers: RESPONSE_HEADERS });
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (path === "/status") {
      const response = await env.REFRESH.get(env.REFRESH.idFromName(SEASON_KEY)).fetch("https://refresh.internal/");
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
    const route = path.match(/^\/stages\/([a-z]+)(?:\/([a-z0-9]+))?$/);
    const notFound = () => html(page("Page not found", '<h1>Page not found</h1><p><a href="/">Go to the season overview</a></p>'), 404);
    if (path && !route) return notFound();

    const season = await env.RESULTS.get(SEASON_KEY, "json");
    if (!season) {
      return html(page("Results pending", "<h1>Zagreb Cubing Series</h1><p>The first results snapshot is pending.</p>"), 503);
    }
    if (!route) return html(overview(season));

    const stage = season.stages.find(stage => stage.slug === route[1]);
    if (!stage) return notFound();
    const results = stageResults(season, stage, route[2]);
    return results === null ? notFound() : html(results);
  },
};
