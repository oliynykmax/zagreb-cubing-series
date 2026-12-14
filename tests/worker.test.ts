import { afterEach, expect, test } from "bun:test";
import worker from "../src/index";
import { SEASON_KEY, STAGES, type Season } from "../src/results";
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

function memoryKv() {
  let snapshot: Season | null = null;
  let writes = 0;
  return {
    REFRESH: {
      idFromName() { throw new Error("Ordinary page requests should not initialize a refresh"); },
      get() { throw new Error("Ordinary page requests should not contact the scheduler"); },
    },
    RESULTS: {
      async get(key: string, type: "json") {
        expect([key, type]).toEqual([SEASON_KEY, "json"]);
        return snapshot;
      },
      async put(key: string, value: string) {
        expect(key).toBe(SEASON_KEY);
        snapshot = JSON.parse(value);
        writes++;
      },
    },
    snapshot: () => snapshot,
    writes: () => writes,
  };
}

function mockWca(stages: unknown[]) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: string) => {
    const path = new URL(input).pathname;
    const index = STAGES.findIndex(stage => path === `/api/v1/competitions/${stage.id}/results`);
    expect(index).toBeGreaterThanOrEqual(0);
    calls.push(STAGES[index].id);
    const stage = stages[index];
    return stage instanceof Response ? stage : Response.json(stage);
  }) as typeof fetch;
  return calls;
}

const request = (path: string) => new Request(`https://zagreb.oliinyk.dev${path}`);

test("refreshes all stages and renders official results and season points using only KV", async () => {
  const env = memoryKv();
  const calls = mockWca([[round, mbld, fmc], [round], [{ ...round, results: [] }]]);
  await refreshSnapshot(env);
  expect(calls).toEqual(STAGES.map(stage => stage.id));
  expect(env.writes()).toBe(1);

  const home = await worker.fetch(request("/"), env);
  const overview = await home.text();
  expect(home.status).toBe(200);
  expect(overview).toContain("Season standings");
  expect(overview).toContain("100.00");
  expect(overview).toContain('href="/stages/iii/555"');
  expect(overview).toContain("Srećko &lt;script&gt;&amp;&lt;/script&gt;");
  expect(overview).not.toContain("<script>");

  const cube = await (await worker.fetch(request("/stages/i/555"), env)).text();
  expect(cube).toContain("1:01.02");
  expect(cube).toContain("DNF");
  expect(cube).toContain("DNS");
  expect(cube).toContain("/persons/2021SREC01");

  const fewest = await (await worker.fetch(request("/stages/i/333fm"), env)).text();
  expect(fewest).toContain("Best (moves)");
  expect(fewest).toContain("26.67");

  const blind = await (await worker.fetch(request("/stages/i/333mbf"), env)).text();
  expect(blind).toContain("48/55 · 59:06");
  expect(blind).not.toContain('<th scope="col">Average</th>');

  const pending = await (await worker.fetch(request("/stages/iii/555"), env)).text();
  expect(pending).toContain("The WCA has yet to publish results for this round.");
  expect((await worker.fetch(request("/stages/iii/333mbf"), env)).status).toBe(404);
  expect(calls).toHaveLength(3);
});

test("retains published rows on empty refresh and avoids writing on upstream failure", async () => {
  const env = memoryKv();
  mockWca([[round], [round], [{ ...round, results: [] }]]);
  await refreshSnapshot(env);
  const original = env.snapshot();

  const revised = { ...round, results: [{ ...result, best: 6030 }] };
  mockWca([[], [revised], [{ ...round, results: [] }]]);
  await refreshSnapshot(env);
  const refreshed = env.snapshot();
  expect(refreshed?.stages[0]).toEqual(original?.stages[0]);
  expect(refreshed?.stages[1].rounds[0].results[0].best).toBe(6030);

  mockWca([[revised], [{ ...round, results: [{ ...result, best: "bad" }] }], []]);
  await expect(refreshSnapshot(env)).rejects.toThrow("ZagrebCubingSeriesII2026");
  mockWca([[revised], new Response(null, { status: 503 }), []]);
  await expect(refreshSnapshot(env)).rejects.toThrow("ZagrebCubingSeriesII2026");
  expect(env.writes()).toBe(2);
  expect(env.snapshot()).toBe(refreshed);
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

  const first = await (await refresh.fetch()).json();
  expect(new Date(first.nextRefreshAt).getTime()).toBeGreaterThan(Date.now());
  expect(await (await refresh.fetch()).json()).toEqual(first);
  expect(env.writes()).toBe(0);

  mockWca([[round], [round], []]);
  await refresh.alarm();
  expect(new Date(timestamp!).getUTCMinutes()).toBe(15);
  expect(env.writes()).toBe(1);
});
