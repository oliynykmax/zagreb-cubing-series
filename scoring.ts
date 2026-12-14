export interface SeriesResult {
  competitorId: string;
  name: string;
  best: number;
  average: number;
}

export interface SeriesRound {
  eventId: string;
  formatId: string;
  results: SeriesResult[];
}

export interface SeriesStage {
  id: string;
  rounds: SeriesRound[];
}

const averageFormats = new Set(["a", "m"]);

function performance(eventId: string, isAverage: boolean, result: SeriesResult) {
  if (eventId === "333mbf") {
    return result.best > 0 ? Math.max(0, 99 - Math.floor(result.best / 10_000_000)) : 0;
  }

  const mark = isAverage ? result.average : result.best;
  return mark > 0 ? 1 / mark : 0;
}

function scoreStage(stage: SeriesStage, names: Map<string, string>) {
  const performancesByEvent = new Map<string, Map<string, number>>();
  const averageEvents = new Set(stage.rounds.filter((round) => averageFormats.has(round.formatId)).map((round) => round.eventId));
  for (const round of stage.rounds) {
    const event = performancesByEvent.get(round.eventId) ?? new Map<string, number>();
    performancesByEvent.set(round.eventId, event);
    for (const result of round.results) {
      names.set(result.competitorId, result.name);
      const mark = performance(round.eventId, averageEvents.has(round.eventId), result);
      event.set(result.competitorId, Math.max(event.get(result.competitorId) ?? 0, mark));
    }
  }

  const totals = new Map<string, number>();
  let eventCount = 0;
  for (const event of performancesByEvent.values()) {
    let benchmark = 0;
    for (const mark of event.values()) benchmark = Math.max(benchmark, mark);
    if (benchmark === 0) continue;

    eventCount++;
    for (const [competitorId, mark] of event) {
      totals.set(competitorId, (totals.get(competitorId) ?? 0) + (100 * mark) / benchmark);
    }
  }

  return { totals, eventCount };
}

function roundScore(score: number) {
  return Math.round(score * 100) / 100;
}

export function scoreSeason(stages: SeriesStage[]) {
  const names = new Map<string, string>();
  const stageScores = stages.map((stage) => scoreStage(stage, names));
  const publishedStageCount = stageScores.filter((stage) => stage.eventCount > 0).length;
  if (publishedStageCount === 0) return [];

  const rows = [...names.entries()].map(([competitorId, name]) => {
    const points = stageScores.map(({ totals, eventCount }) => (
      eventCount ? (totals.get(competitorId) ?? 0) / eventCount : null
    ));
    const seasonPoints = points.reduce<number>((sum, point) => sum + (point ?? 0), 0);
    return {
      competitorId,
      name,
      stages: points.map((point) => point === null ? null : roundScore(point)),
      total: roundScore(seasonPoints / publishedStageCount),
    };
  });

  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name) || a.competitorId.localeCompare(b.competitorId));
  return rankStandings(rows);
}

export function rankStandings<Row extends { total: number }>(rows: readonly Row[]) {
  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || row.total !== rows[index - 1].total) rank = index + 1;
    return { ...row, rank };
  });
}
