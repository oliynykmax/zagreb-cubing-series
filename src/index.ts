import { SERIES_KEY } from "./results";
import { REFRESH_OBJECT_NAME, type SnapshotEnv } from "./refresh";
import { about, overview, page, stageResults } from "./view";

export { SeasonRefresh } from "./refresh";

type Env = SnapshotEnv & {
  REFRESH: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(url: string): Promise<Response> };
  };
};

const CUBE_FAVICON = Uint8Array.from(atob(
  "AAABAAIAEBAAAAEAIADUAAAAJgAAACAgAAABACAAaAEAAPoAAACJUE5HDQoaCgAAAA1JSERSAAAAEAAAABAIAw" +
  "AAACgtD1MAAAAeUExURf///zs0RFtOXNMfMerl6c2Zo6IbL2AjNuN2ga1RYZB+GY0AAAABdFJOUwBA5thmAAAA" +
  "ZElEQVQY032PUQ7AIAhDhy1F7n/h6ZiL+9iamMgLvMBxfMTsXTag2VaS7uRCJrhjPhWJWB0RFxDYpqNRBbxzfE" +
  "Nk9wLEGA+5WCAJMJMS83Y4pnS0lKOmy/QsNh3cd40R+ztuywkoxAJL7K/+mgAAAABJRU5ErkJggolQTkcNChoK" +
  "AAAADUlIRFIAAAAgAAAAIAgDAAAARKSKxgAAACdQTFRF////ICU3JSc4VSI01B4wcjtKXFpo3lZk7c/U9fL2n3" +
  "eDy5SeqBIpuxyUHQAAAAF0Uk5TAEDm2GYAAADvSURBVDjLrZOLDsMgCEWnoILw/9870Fir7ZplGWn6kIPALb5e" +
  "/7YQnt3RLDy5ATF9QsydC5qVfIe4m5ipFLtz3RFzJzHHAJjWRC03FqKeoj8hxrW4GyAcgH0k2lPABAAV9iJBFU" +
  "4AItVzm5l0Byy6DqF8rwXI4oAtgksN2t5V8gSYxVMjaowW6lWaLAvA1h17c+AAVYc2wKobQO27TCB1AFkcEC/Q" +
  "gXTqQjpgi6kVaIBsbZYO5NyBeqODTKDSqkPUFt1aGy0bMH/4EAdRchbVIdplng4dmuzhOnIDuLrH2GgD4GGuoV" +
  "3h14PzxdH7xd59Kw07ozljaQAAAABJRU5ErkJggg==",
), byte => byte.charCodeAt(0));

const RESPONSE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

const LEGACY_STAGE_YEAR = 2026;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const html = (body: string, status = 200) =>
      new Response(request.method === "HEAD" ? null : body, { status, headers: RESPONSE_HEADERS });
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "");
    if (path === "/about") return html(about());
    if (path === "/favicon.ico") {
      return new Response(request.method === "HEAD" ? null : CUBE_FAVICON, {
        headers: {
          "Content-Type": "image/x-icon",
          "Cache-Control": "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (path === "/status") {
      const response = await env.REFRESH.get(env.REFRESH.idFromName(REFRESH_OBJECT_NAME)).fetch("https://refresh.internal/");
      return request.method === "HEAD" ? new Response(null, response) : response;
    }
    const route = path.match(/^\/stages\/(?:(\d{4})\/)?([a-z]+)(?:\/([a-z0-9]+))?$/);
    const notFound = () => html(page("Page not found", '<h1>Page not found</h1><p><a href="/">Go to the series overview</a></p>'), 404);
    if (path && !route) return notFound();

    const years = url.searchParams.getAll("year");
    if (!route && (years.length > 1 || (years.length === 1 && !/^\d{4}$/.test(years[0])))) return notFound();

    const series = await env.RESULTS.get(SERIES_KEY, "json");
    if (!series) {
      return html(page("Results pending", "<h1>Zagreb Cubing Series</h1><p>The first results snapshot is pending.</p>"), 503);
    }
    if (!route) {
      const scope = years.length === 0 ? "all" : Number(years[0]);
      const standings = series.standingsByYear[scope];
      return standings ? html(overview(series, scope, standings)) : notFound();
    }

    const [, routeYear, slug, event] = route;
    const year = routeYear ? Number(routeYear) : LEGACY_STAGE_YEAR;
    const stage = series.stages.find(stage => stage.year === year && stage.slug === slug);
    if (!stage) return notFound();
    const results = stageResults(series, stage, event);
    return results === null ? notFound() : html(results);
  },
};
