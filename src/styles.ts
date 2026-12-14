export const styles = `
:root {
  color-scheme: light;
  --ink: #172338;
  --muted: #54627a;
  --surface: #fff;
  --line: #dce2e9;
  --shade: #f3f5f8;
  --blue: #244875;
  font: 16px/1.5 "Geist", system-ui, sans-serif;
  color: var(--ink);
  background: var(--surface);
}
* { box-sizing: border-box }
body { margin: 0 }
a { color: var(--blue); text-underline-offset: .17em }
a:hover { text-decoration-thickness: .14em }
:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px }
.wrap { width: min(1120px, calc(100% - 48px)); margin-inline: auto }
.skip {
  position: absolute; z-index: 1; top: .5rem; left: .5rem; padding: .5rem .75rem;
  transform: translateY(-180%); background: white; border-radius: .25rem;
}
.skip:focus { transform: none }
.site-header { border-bottom: 1px solid var(--line) }
.header-inner { min-height: 67px; display: flex; align-items: center; justify-content: space-between; gap: .75rem 2rem }
.brand { font-weight: 700 }
.site-header nav { display: flex; flex-wrap: wrap; gap: .25rem .4rem; font-size: .86rem }
.site-header nav a { display: block; padding: .43rem .63rem; color: var(--muted); text-decoration: none }
.site-header nav a:hover, .site-header nav [aria-current] { color: var(--blue); text-decoration: underline }
.site-header nav [aria-current] { font-weight: 700; text-decoration-thickness: .14em }
main { min-height: 68vh; padding-block: 36px 64px }
h1, h2, h3, p { margin: 0 }
h1, h2, h3 { line-height: 1.18; letter-spacing: -.025em; font-weight: 700 }
h1 { font-size: clamp(1.8rem, 4vw, 2.45rem); margin-bottom: .75rem }
h2 { font-size: clamp(1.3rem, 3vw, 1.65rem); margin-bottom: .65rem }
h3 { font-size: 1rem }
.section { margin-top: 42px }
.section-heading { margin-bottom: 15px }
.section-heading h2 { margin-bottom: 0 }
.section-heading p, .empty { color: var(--muted); margin-top: .35rem; font-size: .92rem }
.table-scroll {
  overflow: auto; border-block: 1px solid var(--line);
}
table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: .88rem; font-variant-numeric: tabular-nums }
th, td { padding: .64rem .92rem; border-bottom: 1px solid var(--line); text-align: left; vertical-align: middle }
thead th { background: var(--shade); font-weight: 700; white-space: nowrap }
tbody th { font-weight: 600 }
tbody tr:hover { background: var(--shade) }
tbody tr:last-child > * { border-bottom: 0 }
.table-scroll a { font-weight: 600 }
th small { display: block; color: var(--muted); font-size: .73rem; font-weight: 550; margin-top: .08rem }
.matrix:has(thead th:nth-child(4)) { min-width: 440px }
.matrix tr > :first-child { width: 36% }
.matrix th:not(:first-child), .matrix td { text-align: center }
.matrix .pending { color: var(--muted) }
.muted { color: var(--muted) }
.points-table { min-width: 540px }
.points-table tr > :first-child, .points-table tr > :nth-child(n+3),
.results-table tr > :first-child, .results-table tr > :nth-child(n+3) { text-align: right }
.points-table .total { font-weight: 700 }
.standings-filters, .year-filter { display: flex; flex-wrap: wrap; gap: .35rem }
.standings-filters { margin-bottom: .85rem; font-size: .88rem }
.year-filter a, .standings-filters button { padding: .3rem .6rem; border: 1px solid var(--line); border-radius: .25rem }
.year-filter [aria-current] { color: var(--ink); background: var(--shade); font-weight: 700; text-decoration: none }
.standings-filters button { font: inherit; color: var(--blue); background: var(--surface); cursor: pointer }
.standings-filters button:hover { text-decoration: underline }
.standings-filters button[aria-pressed="true"] { color: var(--surface); background: var(--blue); border-color: var(--blue) }
.about { max-width: 66ch }
.about p + p { margin-top: 1rem }
.stage-meta { display: flex; flex-wrap: wrap; gap: .3rem 1rem; color: var(--muted); font-size: .88rem }
.disciplines { display: flex; flex-wrap: wrap; gap: .25rem .9rem; margin-top: 1.25rem; border-bottom: 1px solid var(--line) }
.disciplines a {
  padding-block: .35rem; border-bottom: 2px solid transparent;
  text-decoration: none; font-size: .88rem;
}
.disciplines a:hover { text-decoration: underline }
.disciplines [aria-current] { font-weight: 700; border-color: var(--blue) }
.stage-section { margin-top: 27px }
.round { margin-top: 24px }
.round-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: .4rem .8rem; margin-bottom: 8px }
.round-heading span { color: var(--muted); font-size: .82rem }
.results-table { min-width: 520px }
.results-table td { white-space: nowrap }
.results-table th[scope="row"] { min-width: 145px }
.results-table .best { font-weight: 730 }
.site-footer {
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: .55rem 2rem;
  padding-block: 18px 26px; border-top: 1px solid var(--line); color: var(--muted); font-size: .81rem;
}
.site-footer div { display: flex; flex-wrap: wrap; gap: .25rem 1rem }
@media (max-width: 620px) {
  .wrap { width: calc(100% - 28px) }
  .header-inner { align-items: flex-start; flex-direction: column; padding-block: .7rem; gap: .45rem }
  .site-header nav { gap: .2rem; margin-left: -.47rem }
  .site-header nav a { padding-inline: .47rem }
  main { padding-block: 20px 44px }
  .section { margin-top: 31px }
  th, td { padding-inline: .65rem }
  .matrix { font-size: .77rem }
  .matrix tr > :first-child { width: 35% }
  .matrix th, .matrix td { padding-inline: .35rem }
  .matrix thead th { font-size: .73rem }
}
`;
