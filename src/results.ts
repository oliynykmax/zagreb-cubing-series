import { scoreSeason, type SeriesStage } from "../scoring";

export const SERIES_KEY = "series:v2";
export const WCA = "https://www.worldcubeassociation.org";

const CATALOG = `${WCA}/api/v0/competitions?q=Zagreb%20Cubing%20Series&per_page=100&page=1`;

export const EVENTS = {
  "333": "3×3×3 Cube",
  "222": "2×2×2 Cube",
  "444": "4×4×4 Cube",
  "555": "5×5×5 Cube",
  "666": "6×6×6 Cube",
  "777": "7×7×7 Cube",
  "333bf": "3×3×3 Blindfolded",
  "333fm": "3×3×3 Fewest Moves",
  "333oh": "3×3×3 One-Handed",
  clock: "Clock",
  minx: "Megaminx",
  pyram: "Pyraminx",
  skewb: "Skewb",
  sq1: "Square-1",
  "444bf": "4×4×4 Blindfolded",
  "555bf": "5×5×5 Blindfolded",
  "333mbf": "3×3×3 Multi-Blind",
  "333mbo": "3×3×3 Multi-Blind (old style)",
  "333ft": "3×3×3 With Feet",
  magic: "Magic",
  mmagic: "Master Magic",
  fto: "Face-Turning Octahedron",
} as const;

export const EVENT_ORDER = [
  "333", "222", "444", "555", "666", "777", "333bf", "333fm", "333oh", "clock",
  "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "333mbf", "333mbo", "333ft",
  "magic", "mmagic", "fto",
] as const satisfies readonly (keyof typeof EVENTS)[];

export const ROUND_NAMES = {
  "0": "Qualification round",
  "1": "First round",
  "2": "Second round",
  "3": "Semi-final",
  b: "B Final",
  c: "Final",
  d: "First round",
  e: "Second round",
  f: "Final",
  g: "Semi-final",
  h: "Qualification round",
};

export const FORMATS = {
  "1": { name: "Best of 1", attempts: 1, average: false },
  "2": { name: "Best of 2", attempts: 2, average: false },
  "3": { name: "Best of 3", attempts: 3, average: false },
  "5": { name: "Best of 5", attempts: 5, average: false },
  m: { name: "Mean of 3", attempts: 3, average: true },
  a: { name: "Average of 5", attempts: 5, average: true },
};

export type EventId = keyof typeof EVENTS;
type StageConfig = { id: string; slug: string; label: string; year: number; date: string };

type Result = {
  id: number;
  wcaId: string | null;
  name: string;
  country: string;
  rank: number;
  best: number;
  average: number;
  attempts: number[];
};

export type Round = {
  id: string;
  event: EventId;
  type: keyof typeof ROUND_NAMES;
  format: keyof typeof FORMATS;
  results: Result[];
};

export type Stage = StageConfig & {
  fetchedAt: string;
  rounds: Round[];
};

export type Standings = ReturnType<typeof scoreSeason>;
export type Scope = "all" | number;

export type SeriesSnapshot = {
  fetchedAt: string;
  stages: Stage[];
  standingsByYear: { all: Standings; [year: number]: Standings | undefined };
};

export function hasResults(stage: Stage): boolean {
  return stage.rounds.some(round => round.results.length > 0);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function knownKey<T extends object>(value: unknown, lookup: T): value is keyof T {
  return typeof value === "string" && Object.hasOwn(lookup, value);
}

function wholeNumber(value: unknown, minimum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

function readResult(value: unknown, round: string): Result {
  if (!record(value)) throw new Error(`Invalid WCA row in ${round}`);
  const { id, pos, wca_id, name, country_iso2, best, average, attempts } = value;
  if (
    !wholeNumber(id, 1) || !wholeNumber(pos, 1) ||
    !(wca_id === null || (typeof wca_id === "string" && /^\d{4}[A-Z]{4}\d{2}$/.test(wca_id))) ||
    typeof name !== "string" || !name.trim() ||
    typeof country_iso2 !== "string" || !/^[A-Z]{2}$/.test(country_iso2) ||
    !wholeNumber(best, -2) || !wholeNumber(average, -2) ||
    !Array.isArray(attempts) || attempts.length > 5 || !attempts.every(attempt => wholeNumber(attempt, -2))
  ) {
    throw new Error(`Invalid WCA row in ${round}`);
  }
  return { id, wcaId: wca_id, name, country: country_iso2, rank: pos, best, average, attempts };
}

function readRounds(value: unknown): Round[] {
  if (!Array.isArray(value)) throw new Error("WCA results must be an array of rounds");

  const ids = new Set<string>();
  return value.map(round => {
    if (!record(round)) throw new Error("Invalid WCA round");
    const { wcif_id: id, event_id: event, round_type_id: type, format_id: format, results } = round;
    if (
      !knownKey(event, EVENTS) || !knownKey(type, ROUND_NAMES) || !knownKey(format, FORMATS) ||
      typeof id !== "string" || !id.startsWith(`${event}-r`) ||
      !/^[1-9]\d*$/.test(id.slice(event.length + 2)) || ids.has(id) || !Array.isArray(results)
    ) {
      throw new Error("Invalid or duplicate WCA round");
    }
    ids.add(id);
    return { id, event, type, format, results: results.map(row => readResult(row, id)) };
  });
}

function stageId(id: string) {
  const match = /^ZagrebCubingSeries([IVXLCDM]+)(\d{4})$/.exec(id);
  if (!match) return null;
  const [, roman, year] = match;
  return { id, slug: roman.toLowerCase(), label: `Stage ${roman}`, year: Number(year) };
}

async function fetchWca(url: string): Promise<Response> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`WCA returned HTTP ${response.status}`);
  return response;
}

function nextCatalogPage(response: Response, url: string): string | undefined {
  const links = response.headers.get("Link") ?? "";
  for (const [, href, parameters] of links.matchAll(/<([^>]+)>([^<]*)/g)) {
    const relation = /;\s*rel\s*=\s*(?:"([^"]+)"|([^;,\s]+))/i.exec(parameters);
    if (!relation || !(relation[1] ?? relation[2]).split(/\s+/).includes("next")) continue;
    const next = new URL(href, url);
    if (next.origin !== WCA || next.pathname !== "/api/v0/competitions") {
      throw new Error("Invalid WCA competition pagination URL");
    }
    return next.href;
  }
}

async function fetchCatalog() {
  const active = new Map<string, StageConfig>();
  const cancelled = new Set<string>();
  const visited = new Set<string>();
  for (let url: string | undefined = CATALOG; url; ) {
    if (visited.has(url)) throw new Error("Repeated WCA competition page");
    visited.add(url);
    const response = await fetchWca(url);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) throw new Error("WCA competition catalog must be an array");
    for (const row of rows) {
      if (!record(row) || typeof row.id !== "string") throw new Error("Invalid WCA competition");
      const stage = stageId(row.id);
      if (!stage) continue;
      if (row.cancelled_at != null || row.cancelled === true) {
        cancelled.add(stage.id);
        active.delete(stage.id);
        continue;
      }
      if (cancelled.has(stage.id)) continue;
      const date = row.start_date;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
        throw new Error(`Invalid WCA start date for ${stage.id}`);
      }
      active.set(stage.id, { ...stage, date });
    }
    url = nextCatalogPage(response, url);
  }
  return { active, cancelled };
}

function scoringStage(stage: Stage): SeriesStage {
  return {
    id: stage.id,
    rounds: stage.rounds.map(round => ({
      eventId: round.event,
      formatId: round.format,
      results: round.results.flatMap(result => result.wcaId ? [{
        competitorId: result.wcaId,
        name: result.name,
        best: result.best,
        average: result.average,
      }] : []),
    })),
  };
}

export async function fetchSeries(previous?: { stages: Omit<Stage, "year">[] } | null): Promise<SeriesSnapshot> {
  const { active, cancelled } = await fetchCatalog();
  const roundsByStage = await Promise.all([...active.values()].map(async config => {
    try {
      const response = await fetchWca(`${WCA}/api/v1/competitions/${config.id}/results`);
      return { ...config, rounds: readRounds(await response.json()) };
    } catch (error) {
      throw new Error(`Could not refresh ${config.id}`, { cause: error });
    }
  }));
  const fetchedAt = new Date().toISOString();
  const byId = new Map(roundsByStage.map(stage => [stage.id, { ...stage, fetchedAt }]));
  for (const prior of previous?.stages ?? []) {
    const id = stageId(prior.id);
    if (!id || cancelled.has(id.id)) continue;
    const current = byId.get(id.id);
    const priorStage = { ...prior, ...id };
    if (hasResults(priorStage) && (!current || !hasResults(current))) {
      byId.set(id.id, { ...priorStage, date: current?.date ?? prior.date });
    }
  }
  const stages = [...byId.values()].sort((a, b) =>
    a.year - b.year || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const byYear = new Map<number, SeriesStage[]>();
  const scoringStages = stages.map(stage => {
    const input = scoringStage(stage);
    const year = byYear.get(stage.year) ?? [];
    year.push(input);
    byYear.set(stage.year, year);
    return input;
  });
  const standingsByYear: SeriesSnapshot["standingsByYear"] = { all: scoreSeason(scoringStages) };
  for (const [year, entries] of byYear) standingsByYear[year] = scoreSeason(entries);
  return { fetchedAt, stages, standingsByYear };
}
