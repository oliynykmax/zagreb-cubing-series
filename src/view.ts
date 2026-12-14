import { rankStandings } from "../scoring";
import { FAVICON_PATH } from "./favicon";
import {
  EVENT_ORDER, EVENTS, FORMATS, ROUND_NAMES, WCA, hasResults,
  type EventId, type Round, type Scope, type SeriesSnapshot, type Stage, type Standings,
} from "./results";
import { styles } from "./styles";

type StandingsSelection = { scope: Scope; country?: "HR" };

const REPOSITORY = "https://github.com/oliynykmax/zagreb-cubing-series";
const countryNames = new Intl.DisplayNames("en", { type: "region" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const stageDateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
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
  return `/stages/${yearLabel(stage.year)}/${stage.slug}${event ? `/${event}` : ""}`;
}

function yearLabel(year: number): string {
  return String(year).padStart(4, "0");
}

function standingsPath({ scope, country }: StandingsSelection): string {
  const params = new URLSearchParams();
  if (scope !== "all") params.set("year", yearLabel(scope));
  if (country) params.set("country", country);
  return params.size ? `/?${params}` : "/";
}

function stageLabel(stage: Stage, scope: Scope = "all"): string {
  return scope === "all" ? `${stage.label} ${yearLabel(stage.year)}` : stage.label;
}

function scopedStages(series: SeriesSnapshot, scope: Scope): Stage[] {
  return scope === "all" ? series.stages : series.stages.filter(stage => stage.year === scope);
}

function person(name: string, wcaId: string | null): string {
  const label = escape(name);
  return wcaId ? `<a href="${WCA}/persons/${encodeURIComponent(wcaId)}">${label}</a>` : label;
}

function countryFlag(code?: string): string {
  if (!code || code === "HR") return "";
  const flag = String.fromCodePoint(...Array.from(code, letter => letter.charCodeAt(0) + 0x1f1a5));
  const name = escape(countryNames.of(code) ?? code);
  return `&nbsp;<span role="img" aria-label="${name}" title="${name}">${flag}</span>`;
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

export function page(title: string, content: string, series?: SeriesSnapshot, selection: StandingsSelection = { scope: "all" }, currentStage?: Stage): string {
  const { scope } = selection;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Zagreb Cubing Series standings and official WCA competition results.">
  <meta name="theme-color" content="#131c2d">
  <title>${escape(title)} | Zagreb Cubing Series</title>
  <link rel="icon" type="image/x-icon" href="${FAVICON_PATH}">
  <style>${styles}</style>
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <span class="brand">Zagreb Cubing Series</span>
      <nav aria-label="Series">
        <a href="${escape(standingsPath(selection))}"${series && !currentStage ? ' aria-current="page"' : ""}>Standings</a>
        ${series ? scopedStages(series, scope).map(stage =>
          `<a href="${stagePath(stage)}"${currentStage?.id === stage.id ? ' aria-current="page"' : ""}>${stageLabel(stage, scope)}</a>`
        ).join("") : ""}
        <a href="/about">About</a>
      </nav>
    </div>
  </header>
  <main class="wrap" id="content">${content}</main>
  <footer class="wrap site-footer">
    <div><a href="${WCA}">World Cube Association</a><a href="${REPOSITORY}">GitHub source</a></div>
    ${series ? `<span>WCA data checked <time datetime="${escape(series.fetchedAt)}">${escape(snapshotFormat.format(new Date(series.fetchedAt)))} UTC</time></span>` : ""}
  </footer>
</body>
</html>`;
}

export function about(): string {
  return page("About", `<article class="about">
    <h1>About</h1>
    <h2>How scoring works</h2>
    <p>For each event, your score is 100 × the stage's best mark ÷ your best mark across its rounds.
      We use the average in events with average or mean rounds, and the single in best-of events.</p>
    <p>For Multi-Blind, we divide your WCA points (solved minus missed) by the best WCA points and multiply by 100.
      Time does not break standings ties.</p>
    <p>A missed event, DNF or DNS earns zero. Events with a valid benchmark count equally toward the stage.
      The total averages the scored stages, out of 100. Competitors with the same total at two decimal places share the rank.</p>
  </article>`);
}

function disciplines(stages: Stage[]): EventId[] {
  const events = new Set(stages.flatMap(stage => stage.rounds.map(round => round.event)));
  return EVENT_ORDER.filter(event => events.has(event));
}

function eventGrid(stages: Stage[], scope: Scope): string {
  const events = disciplines(stages);
  if (!events.length) return '<p class="empty">The WCA has yet to publish the event schedule.</p>';

  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Events by stage">
    <table class="matrix">
      <thead><tr><th scope="col">Discipline</th>${stages.map(stage =>
        `<th scope="col"><a href="${stagePath(stage)}">${stageLabel(stage, scope)}</a><small>${dateFormat.format(new Date(stage.date))}</small></th>`
      ).join("")}</tr></thead>
      <tbody>${events.map(event => `<tr><th scope="row">${EVENTS[event]}</th>${stages.map(stage => {
        const rounds = stage.rounds.filter(round => round.event === event);
        if (!rounds.length) return '<td><span class="muted" aria-label="Not scheduled">–</span></td>';
        const published = rounds.some(round => round.results.length);
        const status = published ? `${rounds.length} ${rounds.length === 1 ? "round" : "rounds"}` : "Pending";
        return `<td><a${published ? "" : ' class="pending"'} href="${stagePath(stage, event)}"
          aria-label="${EVENTS[event]}, ${stageLabel(stage)}, ${status}">${status}</a></td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table>
  </div>`;
}

function pointsTable(stages: Stage[], { scope, country }: StandingsSelection, standings: Standings): string {
  if (!standings.length) return '<p class="empty">Standings will appear once WCA results are published.</p>';
  const countries = new Map<string, string>();
  for (const stage of stages) {
    for (const round of stage.rounds) {
      for (const row of round.results) {
        if (row.wcaId) countries.set(row.wcaId, row.country);
      }
    }
  }
  const visibleRows = country
    ? rankStandings(standings.filter(row => countries.get(row.competitorId) === country))
    : standings;
  if (!visibleRows.length) return '<p class="empty">No Croatian competitors in these standings.</p>';
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="Standings">
    <table class="points-table">
      <thead><tr><th scope="col">Rank</th><th scope="col">Competitor</th><th scope="col">Total</th>${stages.map(stage =>
        `<th scope="col"><a href="${stagePath(stage)}">${stageLabel(stage, scope)}</a>${hasResults(stage) ? "" : "<small>Pending</small>"}</th>`
      ).join("")}</tr></thead>
      <tbody>${visibleRows.map(row => `<tr>
        <td>${row.rank}</td><th scope="row">${person(row.name, row.competitorId)}${countryFlag(countries.get(row.competitorId))}</th>
        <td class="total">${row.total.toFixed(2)}</td>${row.stages.map(points =>
          `<td>${points === null ? '<span class="muted" aria-label="Pending">–</span>' : points.toFixed(2)}</td>`
        ).join("")}
      </tr>`).join("")}</tbody>
    </table>
  </div>`;
}

export function overview(series: SeriesSnapshot, selection: StandingsSelection, standings: Standings): string {
  const { scope, country } = selection;
  const stages = scopedStages(series, scope);
  const scopes: Scope[] = ["all", ...new Set(series.stages.map(stage => stage.year))];
  const title = scope === "all" ? "All-time standings" : `${yearLabel(scope)} standings`;
  return page(title, `<section aria-labelledby="standings">
    <h1 id="standings">${title}</h1>
    <div class="standings-filters">
      <nav class="year-filter" aria-label="Standings by year">${scopes.map(option =>
        `<a href="${escape(standingsPath({ scope: option, country }))}"${option === scope ? ' aria-current="page"' : ""}>${option === "all" ? "All time" : yearLabel(option)}</a>`
      ).join("")}</nav>
      <form method="get" action="/">
        ${scope === "all" ? "" : `<input type="hidden" name="year" value="${yearLabel(scope)}">`}
        <button type="submit" aria-label="Croatian only" title="Croatian only" aria-pressed="${Boolean(country)}"${country ? "" : ' name="country" value="HR"'}><span aria-hidden="true">🇭🇷 ${country ? "☑" : "☐"}</span></button>
      </form>
    </div>
    ${pointsTable(stages, selection, standings)}
  </section>
  <section class="section" aria-labelledby="events">
    <h2 id="events">Official results</h2>
    ${eventGrid(stages, scope)}
  </section>`, series, selection);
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
          <td>${row.rank}</td><th scope="row">${person(row.name, row.wcaId)}</th><td>${escape(row.country)}${countryFlag(row.country)}</td>
          <td class="best">${resultMark(event, row.best)}</td>${showAverage ? `<td>${resultMark(event, row.average, true)}</td>` : ""}
          ${Array.from({ length: format.attempts }, (_, index) => `<td>${resultMark(event, row.attempts[index] ?? 0)}</td>`).join("")}
        </tr>`).join("")}</tbody>
      </table>
    </div>` : '<p class="empty">The WCA has yet to publish results for this round.</p>'}
  </section>`;
}

export function stageResults(series: SeriesSnapshot, stage: Stage, requestedEvent?: string): string | null {
  const events = disciplines([stage]);
  const event = requestedEvent ? events.find(event => event === requestedEvent) : events[0];
  if (requestedEvent && !event) return null;
  const rounds = stage.rounds.filter(round => round.event === event);

  const label = stageLabel(stage);
  return page(event ? `${label} · ${EVENTS[event]}` : label, `<section>
    <h1>${label}</h1>
    <div class="stage-meta"><time datetime="${stage.date}">${stageDateFormat.format(new Date(stage.date))}</time>
      <a href="${WCA}/competitions/${stage.id}/results/all">WCA competition results</a></div>
    ${hasResults(stage) ? "" : '<p class="empty">WCA results are pending.</p>'}
  </section>
  ${event ? `<nav class="disciplines" aria-label="Disciplines in ${stage.label}">${events.map(item =>
      `<a href="${stagePath(stage, item)}"${event === item ? ' aria-current="page"' : ""}>${EVENTS[item]}</a>`
    ).join("")}</nav>
    <section class="section stage-section" aria-labelledby="discipline">
      <div class="section-heading"><h2 id="discipline">${EVENTS[event]}</h2>${event === "333mbf" || event === "333mbo" ?
        "<p>Results show cubes solved / attempted and elapsed time.</p>" : ""}</div>
      ${rounds.map(resultsTable).join("")}
    </section>` : '<p class="empty">The WCA has yet to publish rounds for this stage.</p>'}`, series, { scope: stage.year }, stage);
}
