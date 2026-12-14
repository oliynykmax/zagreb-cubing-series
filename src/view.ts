import {
  EVENT_ORDER, EVENTS, FORMATS, ROUND_NAMES, WCA, YEAR, hasResults,
  type EventId, type Round, type Season, type Stage,
} from "./results";
import { styles } from "./styles";

const REPOSITORY = "https://github.com/oliynykmax/zagreb-cubing-series";
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const snapshotFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

function escape(value: string): string {
  return value.replace(/[&<>"']/g, character => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

function stagePath(stage: Stage, event?: EventId): string {
  return `/stages/${stage.slug}${event ? `/${event}` : ""}`;
}

function person(name: string, wcaId: string | null): string {
  const label = escape(name);
  return wcaId ? `<a href="${WCA}/persons/${encodeURIComponent(wcaId)}">${label}</a>` : label;
}

function time(seconds: number, fraction = ""): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}:${String(remainder).padStart(2, "0")}${fraction}` : `${remainder}${fraction}`;
}

function resultMark(event: EventId, mark: number, isAverage = false): string {
  if (mark === 0) return '<span class="muted" aria-label="No result">–</span>';
  if (mark === -1) return '<abbr title="Did not finish">DNF</abbr>';
  if (mark === -2) return '<abbr title="Did not start">DNS</abbr>';
  if (event === "333fm") return isAverage ? (mark / 100).toFixed(2) : String(mark);
  if (event === "333mbf" || event === "333mbo") {
    const old = mark >= 1_000_000_000;
    const value = old ? mark - 1_000_000_000 : mark;
    const difference = 99 - Math.floor(value / 10_000_000);
    const missed = value % 100;
    const solved = old ? difference : difference + missed;
    const attempted = old ? Math.floor(value / 100_000) % 100 : solved + missed;
    const seconds = old ? value % 100_000 : Math.floor(value / 100) % 100_000;
    return seconds === 99_999 ? `${solved}/${attempted}` : `${solved}/${attempted} · ${time(seconds)}`;
  }
  return time(Math.floor(mark / 100), `.${String(mark % 100).padStart(2, "0")}`);
}

export function page(title: string, content: string, season?: Season, currentStage?: Stage): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Zagreb Cubing Series ${YEAR} season standings and official WCA competition results.">
  <meta name="theme-color" content="#131c2d">
  <title>${escape(title)} | Zagreb Cubing Series</title>
  <style>${styles}</style>
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/">Zagreb Cubing Series</a>
      ${season ? `<nav aria-label="Season">
        <a href="/"${currentStage ? "" : ' aria-current="page"'}>Overview</a>
        ${season.stages.map(stage =>
          `<a href="${stagePath(stage)}"${currentStage?.id === stage.id ? ' aria-current="page"' : ""}>${stage.label}</a>`
        ).join("")}
      </nav>` : ""}
    </div>
  </header>
  <main class="wrap" id="content">${content}</main>
  <footer class="wrap site-footer">
    <div><a href="${WCA}">World Cube Association</a><a href="${REPOSITORY}">GitHub source</a></div>
    ${season ? `<span>WCA data checked <time datetime="${escape(season.fetchedAt)}">${escape(snapshotFormat.format(new Date(season.fetchedAt)))} UTC</time></span>` : ""}
  </footer>
</body>
</html>`;
}

function disciplines(stages: Stage[]): EventId[] {
  const events = new Set(stages.flatMap(stage => stage.rounds.map(round => round.event)));
  return EVENT_ORDER.filter(event => events.has(event));
}

function eventGrid(season: Season): string {
  const events = disciplines(season.stages);
  if (!events.length) return '<p class="empty">The WCA has yet to publish the event schedule.</p>';

  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Events by stage">
    <table class="matrix">
      <thead><tr><th scope="col">Discipline</th>${season.stages.map(stage =>
        `<th scope="col"><a href="${stagePath(stage)}">${stage.label}</a><small>${dateFormat.format(new Date(stage.date))}</small></th>`
      ).join("")}</tr></thead>
      <tbody>${events.map(event => `<tr><th scope="row">${EVENTS[event]}</th>${season.stages.map(stage => {
        const rounds = stage.rounds.filter(round => round.event === event);
        if (!rounds.length) return '<td><span class="muted" aria-label="Not scheduled">–</span></td>';
        const published = rounds.some(round => round.results.length);
        const status = published ? `${rounds.length} ${rounds.length === 1 ? "round" : "rounds"}` : "Pending";
        return `<td><a${published ? "" : ' class="pending"'} href="${stagePath(stage, event)}"
          aria-label="${EVENTS[event]}, ${stage.label}, ${status}">${status}</a></td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table>
  </div>`;
}

function pointsTable(season: Season): string {
  if (!season.standings.length) return '<p class="empty">Standings will appear once WCA results are published.</p>';
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Season standings">
    <table class="points-table">
      <thead><tr><th scope="col">Rank</th><th scope="col">Competitor</th>${season.stages.map(stage =>
        `<th scope="col"><a href="${stagePath(stage)}">${stage.label}</a>${hasResults(stage) ? "" : "<small>Pending</small>"}</th>`
      ).join("")}<th scope="col">Total</th></tr></thead>
      <tbody>${season.standings.map(row => `<tr>
        <td>${row.rank}</td><th scope="row">${person(row.name, row.competitorId)}</th>${row.stages.map(points =>
          `<td>${points === null ? '<span class="muted" aria-label="Pending">–</span>' : points.toFixed(2)}</td>`
        ).join("")}<td class="total">${row.total.toFixed(2)}</td>
      </tr>`).join("")}</tbody>
    </table>
  </div>`;
}

export function overview(season: Season): string {
  return page(`${season.year} season`, `<section class="hero">
    <div class="hero-year">${season.year} season</div>
    <h1>Zagreb Cubing Series</h1>
    <p>Series standings and official WCA results.</p>
    <div class="hero-links"><a href="#standings">Season standings</a><a href="#events">Browse official results</a></div>
  </section>
  <section class="section" aria-labelledby="standings">
    <div class="section-heading"><h2 id="standings">Season standings</h2><p>Series points calculated from published WCA results.</p></div>
    <details class="formula">
      <summary>How season points are calculated</summary>
      <p>For each event, your score is 100 × the stage's best mark ÷ your best mark across its rounds.
        We use the average in events with average or mean rounds, and the single in best-of events.
        For Multi-Blind, we divide your WCA points (solved minus missed) by the best WCA points and multiply by 100. Time does not break season ties.</p>
      <p>A missed event, DNF or DNS earns zero. Events with a valid benchmark count equally toward the stage.
        The total averages the scored stages, out of 100. Competitors with the same total at two decimal places share the rank.</p>
    </details>
    ${pointsTable(season)}
  </section>
  <section class="section" aria-labelledby="events">
    <div class="section-heading"><h2 id="events">Official results</h2><p>Choose a discipline and stage to see its WCA rounds.</p></div>
    ${eventGrid(season)}
  </section>`, season);
}

function resultsTable(round: Round): string {
  const { event, results } = round;
  const format = FORMATS[round.format];
  const showAverage = format.average || results.some(row => row.average !== 0);
  const headers = [event === "333fm" ? "Best (moves)" : "Best", ...(showAverage ? ["Average"] : []),
    ...Array.from({ length: format.attempts }, (_, index) => `Attempt ${index + 1}`)];
  const heading = ROUND_NAMES[round.type];
  return `<section class="round" aria-labelledby="${round.id}">
    <div class="round-heading"><h3 id="${round.id}">${heading}</h3><span>${format.name}</span></div>
    ${results.length ? `<div class="table-scroll" tabindex="0" role="region" aria-labelledby="${round.id}">
      <table class="results-table">
        <thead><tr><th scope="col">Rank</th><th scope="col">Competitor</th><th scope="col">Country</th>
          ${headers.map(header => `<th scope="col">${header}</th>`).join("")}
        </tr></thead>
        <tbody>${results.map(row => `<tr>
          <td>${row.rank}</td><th scope="row">${person(row.name, row.wcaId)}</th><td>${escape(row.country)}</td>
          <td class="best">${resultMark(event, row.best)}</td>${showAverage ? `<td>${resultMark(event, row.average, true)}</td>` : ""}
          ${Array.from({ length: format.attempts }, (_, index) => `<td>${resultMark(event, row.attempts[index] ?? 0)}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
    </div>` : '<p class="empty">The WCA has yet to publish results for this round.</p>'}
  </section>`;
}

export function stageResults(season: Season, stage: Stage, requestedEvent?: string): string | null {
  const events = disciplines([stage]);
  const event = requestedEvent ? events.find(event => event === requestedEvent) : events[0];
  if (requestedEvent && !event) return null;
  const rounds = stage.rounds.filter(round => round.event === event);

  return page(event ? `${stage.label} · ${EVENTS[event]}` : stage.label, `<section class="stage-hero">
    <div class="stage-meta"><time datetime="${stage.date}">${dateFormat.format(new Date(stage.date))} ${season.year}</time>
      <span class="status${hasResults(stage) ? " published" : ""}">${hasResults(stage) ? "Results published" : "Results pending"}</span></div>
    <h1>${stage.label}</h1>
    <a class="source" href="${WCA}/competitions/${stage.id}/results/all">View official results on the WCA</a>
  </section>
  ${event ? `<nav class="disciplines" aria-label="Disciplines in ${stage.label}">${events.map(item =>
      `<a href="${stagePath(stage, item)}"${event === item ? ' aria-current="page"' : ""}>${EVENTS[item]}</a>`
    ).join("")}</nav>
    <section class="section stage-section" aria-labelledby="discipline">
      <div class="section-heading"><h2 id="discipline">${EVENTS[event]}</h2>${event === "333mbf" || event === "333mbo" ?
        "<p>Results show cubes solved / attempted and elapsed time.</p>" : ""}</div>
      ${rounds.map(resultsTable).join("")}
    </section>` : '<p class="empty">The WCA has yet to publish rounds for this stage.</p>'}`, season, stage);
}
