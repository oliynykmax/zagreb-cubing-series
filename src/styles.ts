export const styles = `
:root {
  color-scheme: light;
  --ink: #172338;
  --muted: #54627a;
  --paper: #f5f7fb;
  --surface: #fff;
  --line: #dce3ee;
  --blue: #2443a8;
  --navy: #131c2d;
  --gold: #f8c46b;
  font: 16px/1.5 "Geist", system-ui, sans-serif;
  color: var(--ink);
  background: var(--paper);
}
* { box-sizing: border-box }
body { margin: 0 }
a { color: var(--blue); text-underline-offset: .17em }
a:hover { text-decoration-thickness: .14em }
:focus-visible { outline: 2px solid #4168e3; outline-offset: 3px }
header :focus-visible, .hero :focus-visible { outline-color: var(--gold) }
.wrap { width: min(1120px, calc(100% - 48px)); margin-inline: auto }
.skip {
  position: absolute; z-index: 1; top: .5rem; left: .5rem; padding: .5rem .75rem;
  transform: translateY(-180%); background: white; border-radius: .25rem;
}
.skip:focus { transform: none }
.site-header { color: #fff; background: var(--navy); border-bottom: 1px solid #344157 }
.header-inner { min-height: 67px; display: flex; align-items: center; justify-content: space-between; gap: .75rem 2rem }
.brand { font-size: .99rem; font-weight: 750; letter-spacing: -.025em }
.site-header a { color: inherit; text-decoration: none }
.site-header nav { display: flex; flex-wrap: wrap; gap: .25rem .4rem; font-size: .86rem }
.site-header nav a { display: block; padding: .43rem .63rem; color: #c9d4e5; border-radius: .34rem }
.site-header nav a:hover, .site-header nav [aria-current] { color: #fff; background: #2b3b58 }
main { min-height: 68vh; padding-block: 36px 64px }
h1, h2, h3, p { margin: 0 }
h1, h2, h3 { line-height: 1.12; letter-spacing: -.035em }
h1 { font-size: clamp(2.4rem, 6vw, 4.65rem); max-width: 13ch; font-weight: 790 }
h2 { font-size: clamp(1.5rem, 3vw, 2rem); font-weight: 760 }
h3 { font-size: 1.13rem; font-weight: 730 }
.hero {
  padding: clamp(24px, 5vw, 64px);
  color: #fff; background: linear-gradient(118deg, #172746, #232f57 68%, #293859);
  border-radius: 12px; border-top: 3px solid var(--gold);
}
.hero-year { margin-bottom: 13px; color: #fcd491; font-size: .9rem; font-weight: 700 }
.hero p { margin-top: 15px; color: #e0e8f7 }
.hero-links { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 24px }
.hero-links a {
  display: inline-block; padding: .53rem .85rem; border: 1px solid #8090b3; border-radius: .38rem;
  color: white; text-decoration: none; font-size: .86rem; font-weight: 650;
}
.hero-links a:first-child { color: var(--navy); background: var(--gold); border-color: var(--gold) }
.hero-links a:hover { text-decoration: underline }
.section { margin-top: 42px }
.section-heading { margin-bottom: 15px }
.section-heading p, .empty { color: var(--muted); margin-top: .35rem; font-size: .92rem }
.table-scroll {
  overflow: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 8px;
}
table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: .88rem; font-variant-numeric: tabular-nums }
th, td { padding: .64rem .92rem; border-bottom: 1px solid var(--line); text-align: left; vertical-align: middle }
thead th { background: #eaf0fa; font-size: .8rem; font-weight: 740; white-space: nowrap }
tbody th { font-weight: 660 }
tbody tr:nth-child(even) { background: #f8faff }
tbody tr:hover { background: #edf3fd }
tbody tr:last-child > * { border-bottom: 0 }
.table-scroll a { font-weight: 650; text-decoration-color: #9eade4 }
.table-scroll a:hover { text-decoration-color: currentColor }
th small { display: block; color: var(--muted); font-size: .73rem; font-weight: 550; margin-top: .08rem }
.matrix { min-width: 440px; table-layout: fixed }
.matrix tr > :first-child { width: 36% }
.matrix th:not(:first-child), .matrix td { text-align: center }
.matrix .pending { color: #674718; text-decoration-color: #ae884d }
.muted { color: var(--muted) }
.points-table { min-width: 540px }
.points-table tr > :first-child, .points-table tr > :nth-child(n+3),
.results-table tr > :first-child, .results-table tr > :nth-child(n+3) { text-align: right }
.points-table .total { color: #243a91; font-weight: 740; background: #e8edfb }
.formula { margin-bottom: 13px; padding: .65rem .9rem; border: 1px solid var(--line); border-radius: 8px; background: var(--surface) }
.formula summary { width: fit-content; color: var(--blue); cursor: pointer; font-size: .88rem; font-weight: 700 }
.formula p { max-width: 72ch; margin-top: .65rem; font-size: .88rem }
.stage-hero { padding-block: .35rem .5rem }
.stage-hero h1 { margin: .45rem 0 }
.stage-meta { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .8rem; color: var(--muted); font-size: .87rem }
.status { padding: .16rem .52rem; border-radius: .26rem; background: #f7e9cc; color: #674718; font-weight: 700 }
.status.published { background: #e0f2e8; color: #205a3e }
.source { font-size: .88rem }
.disciplines { display: flex; flex-wrap: wrap; gap: .45rem; margin-top: 23px }
.disciplines a {
  border-radius: .36rem; padding: .43rem .65rem; border: 1px solid var(--line);
  background: #fff; text-decoration: none; font-size: .84rem; font-weight: 660;
}
.disciplines a:hover { border-color: var(--blue) }
.disciplines [aria-current] { color: white; background: var(--blue); border-color: var(--blue) }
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
  .matrix { min-width: 0; font-size: .77rem }
  .matrix tr > :first-child { width: 35% }
  .matrix th, .matrix td { padding-inline: .35rem }
  .matrix thead th { font-size: .73rem }
}
`;
