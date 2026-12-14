import { afterEach, expect, test } from "bun:test";
import worker from "../src/index";
import { fetchSeries, type SeriesSnapshot } from "../src/results";
import { refreshSnapshot, SeasonRefresh } from "../src/refresh";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const result = {
  id: 1,
  wca_id: "2021SREC01",
  pos: 1,
  name: "Srećko <script>&</script>",
  country_iso2: "HR",
  best: 6102,
  average: -1,
  attempts: [6102, -1, -2, 0, 0],
};
const round = {
  event_id: "555",
  wcif_id: "555-r1",
  round_type_id: "c",
  format_id: "a",
  results: [result],
};
const mbld = {
  ...round,
  event_id: "333mbf",
  wcif_id: "333mbf-r1",
  format_id: "2",
  results: [{ ...result, best: 580354607, average: 0, attempts: [580354607, -1, 0, 0, 0] }],
};
const fmc = {
  ...round,
  event_id: "333fm",
  wcif_id: "333fm-r1",
  format_id: "m",
  results: [{ ...result, best: 25, average: 2667, attempts: [25, 27, 28, 0, 0] }],
};
const fto = { ...round, event_id: "fto", wcif_id: "fto-r1", results: [] };
const stages = [
  { id: "ZagrebCubingSeriesI2026", start_date: "2026-05-17" },
  { id: "ZagrebCubingSeriesII2026", start_date: "2026-06-06" },
  { id: "ZagrebCubingSeriesIII2026", start_date: "2026-12-13" },
  { id: "ZagrebCubingSeriesI2027", start_date: "2027-01-06" },
];

function memoryKv() {
  let snapshot: SeriesSnapshot | null = null;
  let writes = 0;
  return {
    REFRESH: {
      idFromName() { throw new Error("Ordinary page requests should not initialize a refresh"); },
      get() { throw new Error("Ordinary page requests should not contact the scheduler"); },
    },
    RESULTS: {
      async get(key: string, type: "json") {
        expect([key, type]).toEqual(["series:v2", "json"]);
        return snapshot;
      },
      async put(key: string, value: string) {
        expect(key).toBe("series:v2");
        snapshot = JSON.parse(value);
        writes++;
      },
    },
    snapshot: () => snapshot,
    writes: () => writes,
  };
}

function mockWca(results: unknown[], catalog: (unknown[] | Response)[] = [stages]) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: string) => {
    const url = new URL(input);
    expect(url.origin).toBe("https://www.worldcubeassociation.org");
    if (url.pathname === "/api/v0/competitions") {
      expect(url.searchParams.get("q")).toBe("Zagreb Cubing Series");
      expect(url.searchParams.get("per_page")).toBe("100");
      const page = Number(url.searchParams.get("page"));
      calls.push(`catalog page ${page}`);
      const entries = catalog[page - 1];
      return entries instanceof Response ? entries : Response.json(entries);
    }
    const index = stages.findIndex(stage => url.pathname === `/api/v1/competitions/${stage.id}/results`);
    expect(index).toBeGreaterThanOrEqual(0);
    calls.push(stages[index].id);
    const stage = results[index];
    return stage instanceof Response ? stage : Response.json(stage);
  }) as typeof fetch;
  return calls;
}

const request = (path: string) => new Request(`https://zagreb.oliinyk.dev${path}`);

test("discovers paginated stages and serves scoped pages and bookmarked results using only KV", async () => {
  const env = memoryKv();
  const firstPage = Response.json([
    stages[3],
    { ...stages[3], id: "ZagrebCubingSeriesI2027SideEvent" },
    { ...stages[3], id: "ZagrebCubingSeriesII2027", cancelled_at: "2026-12-10T09:00:00Z" },
  ], {
    headers: {
      Link: '<?q=Zagreb%20Cubing%20Series&per_page=100&page=2>; rel="next", <?page=3>; rel="last"',
    },
  });
  const calls = mockWca([[round, mbld, fmc], [round], [{ ...round, results: [] }], [fto]], [
    firstPage, [stages[2], stages[1], stages[0], stages[0]],
  ]);
  await refreshSnapshot(env);
  expect(calls.slice(0, 2)).toEqual(["catalog page 1", "catalog page 2"]);
  expect(calls.slice(2).sort()).toEqual(stages.map(stage => stage.id).sort());
  expect(env.writes()).toBe(1);

  const home = await worker.fetch(request("/"), env);
  const overview = await home.text();
  expect(home.status).toBe(200);
  expect(overview).toContain("All-time standings");
  expect(overview).toContain("100.00");
  expect(overview).toContain('href="/stages/2026/iii/555"');
  expect(overview).toContain('href="/stages/2026/i">Stage I 2026');
  expect(overview).toContain('href="/stages/2027/i">Stage I 2027');
  expect(overview).toContain("Srećko &lt;script&gt;&amp;&lt;/script&gt;");
  expect(overview).not.toContain("<script>");

  const for2026 = await (await worker.fetch(request("/?year=2026"), env)).text();
  expect(for2026).toContain("2026 standings");
  expect(for2026).toContain('href="/?year=2026" aria-current="page"');
  expect(for2026).toContain("100.00");
  expect(for2026).not.toContain("/stages/2027");

  const for2027 = await (await worker.fetch(request("/?year=2027"), env)).text();
  expect(for2027).toContain("2027 standings");
  expect(for2027).toContain("Standings will appear once WCA results are published.");
  const pendingCroatian = await (await worker.fetch(request("/?year=2027&country=HR"), env)).text();
  expect(pendingCroatian).toContain("Standings will appear once WCA results are published.");
  expect(for2027).toContain('href="/stages/2027/i/fto"');
  expect(for2027).not.toContain("/stages/2026");
  expect((await worker.fetch(request("/?year=2028"), env)).status).toBe(404);
  expect((await worker.fetch(request("/?year=2026&year=2027"), env)).status).toBe(404);
  expect((await worker.fetch(request("/?year=other"), env)).status).toBe(404);

  const cube = await (await worker.fetch(request("/stages/2026/i/555"), env)).text();
  expect(await (await worker.fetch(request("/stages/i/555"), env)).text()).toBe(cube);
  expect(await (await worker.fetch(request("/stages/i"), env)).text()).toBe(cube);
  expect(cube).toContain("1:01.02");
  expect(cube).toContain("DNF");
  expect(cube).toContain("DNS");
  expect(cube).toContain("/persons/2021SREC01");

  const fewest = await (await worker.fetch(request("/stages/2026/i/333fm"), env)).text();
  expect(fewest).toContain("Best (moves)");
  expect(fewest).toContain("26.67");

  const blind = await (await worker.fetch(request("/stages/2026/i/333mbf"), env)).text();
  expect(blind).toContain("48/55 · 59:06");
  expect(blind).not.toContain('<th scope="col">Average</th>');

  const pending = await (await worker.fetch(request("/stages/2027/i"), env)).text();
  expect(pending).toBe(await (await worker.fetch(request("/stages/2027/i/fto"), env)).text());
  expect(pending).toContain("Stage I 2027");
  expect(pending).toContain('<time datetime="2027-01-06">6 Jan 2027</time>');
  expect(pending).toContain("Face-Turning Octahedron");
  expect(pending).toContain(">ao5</span>");
  expect(pending).toContain("The WCA has yet to publish results for this round.");
  expect((await worker.fetch(request("/stages/2026/iii/333mbf"), env)).status).toBe(404);
  expect((await worker.fetch(request("/stages/2027/ii"), env)).status).toBe(404);
  expect(calls).toHaveLength(6);
});

test("Croatian only reranks standings without changing scores or official results", async () => {
  const env = memoryKv();
  const croatianLeader = { ...result, name: "Croatian Leader", average: 3000 };
  const visitor = {
    ...result, id: 2, wca_id: "2026VISI01", pos: 2, name: "Visiting Cuber", country_iso2: "SI", average: 4000,
  };
  const croatianThird = {
    ...result, id: 3, wca_id: "2026THIR01", pos: 3, name: "Croatian Third", average: 6000,
  };
  const croatianTied = {
    ...result, id: 4, wca_id: "2026TIED01", pos: 3, name: "Croatian Tied", average: 6000,
  };
  mockWca([
    [{ ...round, results: [croatianLeader, visitor, croatianThird, croatianTied] }],
    [],
    [],
    [{ ...round, results: [{ ...visitor, pos: 1 }] }],
  ]);
  await refreshSnapshot(env);

  const byYear = await (await worker.fetch(request("/?year=2026"), env)).text();
  expect(byYear).toContain('<td>3</td><th scope="row"><a href="https://www.worldcubeassociation.org/persons/2026THIR01">Croatian Third</a></th>');
  expect(byYear).toContain("Visiting Cuber");
  expect(byYear).toContain('<input type="hidden" name="year" value="2026">');
  expect(byYear).toContain('aria-label="Croatian only"');
  expect(byYear).toContain('aria-pressed="false" name="country" value="HR"><span aria-hidden="true">🇭🇷 ☐</span></button>');

  const filtered = await (await worker.fetch(request("/?year=2026&country=HR"), env)).text();
  expect(filtered).toContain("Croatian Leader");
  expect(filtered).not.toContain("Visiting Cuber");
  expect(filtered.replace(/\s+/g, " ")).toContain(
    '<td>2</td><th scope="row"><a href="https://www.worldcubeassociation.org/persons/2026THIR01">Croatian Third</a></th>' +
    ' <td class="total">50.00</td><td>50.00</td>',
  );
  expect(filtered).toContain('<td>2</td><th scope="row"><a href="https://www.worldcubeassociation.org/persons/2026TIED01">Croatian Tied</a></th>');
  expect(filtered).toContain('<form method="get" action="/">');
  expect(filtered).toContain('<input type="hidden" name="year" value="2026">');
  expect(filtered).toContain('aria-pressed="true"><span aria-hidden="true">🇭🇷 ☑</span></button>');
  expect(filtered).not.toContain('name="country"');
  expect(filtered).toContain('href="/?country=HR">All time</a>');
  expect(filtered).toContain('href="/?year=2027&amp;country=HR">2027</a>');

  const allTime = await (await worker.fetch(request("/?country=HR"), env)).text();
  expect(allTime).toContain("Croatian Third");
  expect(allTime).not.toContain("Visiting Cuber");
  expect(allTime).not.toContain('name="year"');
  expect(allTime).toContain('href="/?year=2026&amp;country=HR">2026</a>');

  const noCroatian = await (await worker.fetch(request("/?year=2027&country=HR"), env)).text();
  expect(noCroatian).toContain("No Croatian competitors in these standings.");
  expect(noCroatian).not.toContain("Visiting Cuber");

  const stagePath = "/stages/2026/i/555";
  const official = await (await worker.fetch(request(stagePath), env)).text();
  expect(official).toContain("Visiting Cuber");
  expect(await (await worker.fetch(request(`${stagePath}?country=HR`), env)).text()).toBe(official);
  expect(env.writes()).toBe(1);
});

test("all-time standings give each published stage equal weight and year standings use that year's stages", async () => {
  const valid = { ...round, results: [{ ...result, average: 6000 }] };
  const crossYear = { ...round, results: [
    { ...result, average: 6000, pos: 2 },
    { ...result, id: 2, wca_id: "2026FAST01", name: "Fast Cuber", average: 3000 },
  ] };
  mockWca([[valid], [valid], [{ ...round, results: [] }], [crossYear]]);
  const { standingsByYear } = await fetchSeries();
  expect(standingsByYear.all.map(({ total, stages }) => ({ total, stages }))).toEqual([
    { total: 83.33, stages: [100, 100, null, 50] },
    { total: 33.33, stages: [0, 0, null, 100] },
  ]);
  expect(standingsByYear[2026]?.map(row => row.total)).toEqual([100]);
  expect(standingsByYear[2027]?.map(row => row.total)).toEqual([100, 50]);
});

test("retains published rows on empty refresh and avoids writing on upstream failure", async () => {
  const env = memoryKv();
  mockWca([[round], [round], [{ ...round, results: [] }], [fto]]);
  await refreshSnapshot(env);
  const original = env.snapshot();

  const revised = { ...round, results: [{ ...result, best: 6030 }] };
  mockWca([[], [revised], [{ ...round, results: [] }], [fto]]);
  await refreshSnapshot(env);
  const refreshed = env.snapshot();
  expect(refreshed?.stages[0]).toEqual(original?.stages[0]);
  expect(refreshed?.stages[1].rounds[0].results[0].best).toBe(6030);

  mockWca([[revised], [{ ...round, results: [{ ...result, best: "bad" }] }], [], [fto]]);
  await expect(refreshSnapshot(env)).rejects.toThrow("ZagrebCubingSeriesII2026");
  mockWca([[revised], new Response(null, { status: 503 }), [], [fto]]);
  await expect(refreshSnapshot(env)).rejects.toThrow("ZagrebCubingSeriesII2026");
  mockWca([], [new Response(null, { status: 503 })]);
  await expect(refreshSnapshot(env)).rejects.toThrow("HTTP 503");
  expect(env.writes()).toBe(2);
  expect(env.snapshot()).toBe(refreshed);
});

test("recovers published stages missing from discovery and normalizes stages from the old snapshot", async () => {
  const valid = { ...round, results: [{ ...result, average: 6000 }] };
  mockWca([[valid], [valid], [], [fto]]);
  const first = await fetchSeries();
  const legacy = { stages: first.stages.filter(stage => stage.year === 2026).map(({ year, ...stage }) => stage) };

  mockWca([[], [], [], [fto]], [[stages[3]]]);
  const incomplete = await fetchSeries(legacy);
  expect(incomplete.stages.map(stage => [stage.id, stage.year])).toEqual([
    [stages[0].id, 2026], [stages[1].id, 2026], [stages[3].id, 2027],
  ]);
  expect(incomplete.standingsByYear[2026]?.[0].total).toBe(100);

  mockWca([], [[]]);
  const empty = await fetchSeries(incomplete);
  expect(empty.stages).toEqual(first.stages.slice(0, 2));
  expect(empty.standingsByYear.all[0].total).toBe(100);

  mockWca([], [[{ ...stages[0], cancelled_at: "2026-12-10T09:00:00Z" }]]);
  const cancelled = await fetchSeries(empty);
  expect(cancelled.stages.map(stage => stage.id)).toEqual([stages[1].id]);
});

test("starts one alarm and schedules the following refresh at minute 15", async () => {
  let timestamp: number | null = null;
  const env = memoryKv();
  const refresh = new SeasonRefresh({
    storage: {
      async getAlarm() { return timestamp; },
      async setAlarm(next) { timestamp = next; },
    },
    blockConcurrencyWhile: async (callback) => callback(),
  }, env);

  const first = await (await worker.fetch(request("/status"), {
    ...env,
    REFRESH: {
      idFromName(name) {
        expect(name).toBe("season:2026");
        return "existing refresh object";
      },
      get(id) {
        expect(id).toBe("existing refresh object");
        return refresh;
      },
    },
  })).json();
  expect(new Date(first.nextRefreshAt).getTime()).toBeGreaterThan(Date.now());
  expect(await (await refresh.fetch()).json()).toEqual(first);
  expect(env.writes()).toBe(0);

  mockWca([[round], [round], [], [fto]]);
  await refresh.alarm();
  expect(new Date(timestamp!).getUTCMinutes()).toBe(15);
  expect(env.writes()).toBe(1);
});
