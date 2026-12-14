import { scoreSeason } from "../scoring";

export const YEAR = 2026;
export const SEASON_KEY = "season:2026";
export const WCA = "https://www.worldcubeassociation.org";

export const STAGES = [
  { slug: "i", label: "Stage I", id: "ZagrebCubingSeriesI2026", date: "2026-05-17" },
  { slug: "ii", label: "Stage II", id: "ZagrebCubingSeriesII2026", date: "2026-06-06" },
  { slug: "iii", label: "Stage III", id: "ZagrebCubingSeriesIII2026", date: "2026-12-13" },
] as const;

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
} as const;

export const EVENT_ORDER = [
  "333", "222", "444", "555", "666", "777", "333bf", "333fm", "333oh", "clock",
  "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "333mbf", "333mbo", "333ft",
  "magic", "mmagic",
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
export type StageConfig = (typeof STAGES)[number];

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

export type Season = {
  year: typeof YEAR;
  fetchedAt: string;
  stages: Stage[];
  standings: ReturnType<typeof scoreSeason>;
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

export async function fetchSeason(previous?: Season | null): Promise<Season> {
  const rounds = await Promise.all(STAGES.map(async stage => {
    try {
      const response = await fetch(`${WCA}/api/v1/competitions/${stage.id}/results`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`WCA returned HTTP ${response.status}`);
      return readRounds(await response.json());
    } catch (error) {
      throw new Error(`Could not refresh ${stage.id}`, { cause: error });
    }
  }));

  const fetchedAt = new Date().toISOString();
  const stages = STAGES.map((config, index) => {
    const stage = { ...config, fetchedAt, rounds: rounds[index] };
    const priorStage = previous?.stages.find(prior => prior.id === config.id);
    return !hasResults(stage) && priorStage && hasResults(priorStage) ? priorStage : stage;
  });
  const standings = scoreSeason(stages.map(stage => ({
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
  })));
  return { year: YEAR, fetchedAt, stages, standings };
}
