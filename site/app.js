/* Valo Peeps Tourney Stats
   Everything on the site is calculated here from window.STATS (built by scripts/build_data.py).
   Views are chosen by the URL hash: #home, #leaderboard, #players, #matches, #agents, #records,
   #compare, #p-<player id> and #m-<game id>. */
(() => {
'use strict';
const D = window.STATS;
const app = document.getElementById('app');
const tip = document.getElementById('tip');

/* ---------------- helpers ---------------- */
const ESC = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const f0 = v => Math.round(v).toLocaleString('en');
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const f2 = v => v.toFixed(2);
const pct = v => Math.round(v * 100) + '%';
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f0(Math.abs(v));
const sum = (a, fn) => a.reduce((t, x) => t + fn(x), 0);
// Comparator: by(fn) sorts highest first, by(fn, 1) lowest first.
const by = (fn, dir = -1) => (a, b) => (fn(a) - fn(b)) * dir;
const mins = s => s >= 3600 ? `${Math.floor(s / 3600)}h ${String(Math.round(s % 3600 / 60)).padStart(2, '0')}m` : `${Math.round(s / 60)} min`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const store = {
  get(k, d) { try { const v = localStorage.getItem('vpt-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vpt-' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const ROLE = {Astra:'Controller',Breach:'Initiator',Brimstone:'Controller',Chamber:'Sentinel',Clove:'Controller',Cypher:'Sentinel',Deadlock:'Sentinel',Fade:'Initiator',Gekko:'Initiator',Harbor:'Controller',Hush:'Duelist',Iso:'Duelist',Jett:'Duelist','KAY/O':'Initiator',Killjoy:'Sentinel',Miks:'Controller',Neon:'Duelist',Omen:'Controller',Phoenix:'Duelist',Raze:'Duelist',Reyna:'Duelist',Sage:'Sentinel',Skye:'Initiator',Sova:'Initiator',Tejo:'Initiator',Veto:'Sentinel',Viper:'Controller',Vyse:'Sentinel',Waylay:'Duelist',Yoru:'Duelist'};
const ROLES = ['Duelist', 'Initiator', 'Controller', 'Sentinel'];

const GLOSS = [
  ['ACS', 'Average combat score. The game\'s own rating of how much you impacted each round: kills, damage, multi-kills and assists all add to it. Around 200 is solid; 300+ is carrying.'],
  ['K/D', 'Kills divided by deaths. Above 1.00 means you got more kills than you gave away.'],
  ['K / D / A', 'Kills, deaths and assists.'],
  ['+/−', 'Kills minus deaths.'],
  ['HS%', 'Headshot percentage: how many of your hits landed on the head.'],
  ['ADR', 'Average damage per round.'],
  ['KAST', 'Share of rounds where you got a Kill, an Assist, Survived, or were Traded by a teammate. High KAST means you were useful almost every round.'],
  ['First bloods', 'Times you got the first kill of a round. First deaths are the opposite.'],
  ['Multi-kills', 'Rounds where you got three or more kills.'],
  ['Aces', 'Rounds where you killed all five enemies by yourself.'],
  ['Plants / Defuses', 'Spikes planted and defused.'],
];

/* ---------------- indexes ---------------- */
const YEARS = D.events.map(e => e.year);
const LAST = YEARS[YEARS.length - 1];
const EV = Object.fromEntries(D.events.map(e => [e.year, e]));
const G = Object.fromEntries(D.games.map(g => [g.id, g]));
const P = Object.fromEntries(D.players.map(p => [p.ign, p]));
const PID = Object.fromEntries(D.players.map(p => [p.id, p]));
const TEAMOF = {}, ROSTER = {};
for (const t of D.teams) {
  TEAMOF[`${t.year}|${t.ign}`] = t.team;
  (ROSTER[`${t.year}|${t.team}`] ||= []).push(t.ign);
}
const gameRows = {};
for (const r of D.perf) (gameRows[r.g] ||= []).push(r);
const ord = g => g.year * 100 + g.seq;
const perfOrd = r => ord(G[r.g]);

// Final standings each year: champion first, then teams ordered by how late they were knocked out.
const PLACE = {};
for (const e of D.events) {
  const gs = D.games.filter(g => g.year === e.year);
  const teams = [...new Set(gs.flatMap(g => [g.a, g.b]))];
  const last = t => Math.max(...gs.filter(g => g.a === t || g.b === t).map(g => g.seq));
  PLACE[`${e.year}|${e.winner}`] = 1;
  teams.filter(t => t !== e.winner).sort((x, y) => last(y) - last(x)).forEach((t, i) => { PLACE[`${e.year}|${t}`] = i + 2; });
}
const PLACE_NAME = ['', 'Champions', 'Runner-up', '3rd place', '4th place'];
const isChamp = (year, ign) => PLACE[`${year}|${TEAMOF[`${year}|${ign}`]}`] === 1;
const teamName = (year, t) => `Team ${t}`;

/* ---------------- stats ---------------- */
const COUNTS = ['k', 'd', 'a', 'fk', 'fd', 'mk', 'aces', 'plants', 'defuses'];
const AVGS = ['acs', 'adr', 'hs', 'kast', 'ddd'];
function agg(rows) {
  const s = {n: rows.length, w: 0, agents: {}};
  for (const k of [...COUNTS, ...AVGS]) s[k] = 0;
  for (const r of rows) {
    s.w += r.win;
    for (const k of COUNTS) s[k] += r[k];
    for (const k of AVGS) s[k] += r[k];
    const ag = r.agent || 'Unknown';
    s.agents[ag] = (s.agents[ag] || 0) + 1;
  }
  const n = s.n || 1;
  for (const k of AVGS) s[k] /= n;
  s.l = s.n - s.w;
  s.kd = s.k / Math.max(1, s.d);
  s.pm = s.k - s.d;
  s.winPct = s.w / n;
  const ags = Object.entries(s.agents).filter(([a]) => a !== 'Unknown').sort((a, b) => b[1] - a[1]);
  s.main = ags[0]?.[0];
  s.nAgents = ags.length;
  return s;
}
const inYear = y => r => y === 'all' || r.year === y;
const statsCache = {};
function playerStats(year) {
  if (statsCache[year]) return statsCache[year];
  const rows = D.perf.filter(inYear(year));
  const groups = {};
  for (const r of rows) (groups[r.ign] ||= []).push(r);
  const ys = year === 'all' ? YEARS : [year];
  const list = Object.entries(groups).map(([ign, rs]) => {
    const s = agg(rs);
    s.ign = ign; s.rows = rs;
    s.titles = ys.filter(y => isChamp(y, ign)).length;
    s.years = [...new Set(rs.map(r => r.year))];
    return s;
  });
  return (statsCache[year] = list);
}
const ALL = Object.fromEntries(playerStats('all').map(s => [s.ign, s]));
const mainAgent = ign => ALL[ign]?.main;

/* ---------------- small renderers ---------------- */
const agentSrc = a => a && a !== 'Unknown' ? `assets/agents/${slug(a)}.webp` : null;
const mapSrc = m => `assets/maps/${slug(m)}.webp`;
function agentIco(a, cls = '') {
  const src = agentSrc(a);
  return src
    ? `<img class="ico ${cls}" src="${src}" alt="${esc(a)}" title="${esc(a)}" loading="lazy" width="40" height="40">`
    : `<span class="ico ico-f ${cls}" title="No agent recorded">?</span>`;
}
const avatar = (ign, cls = '') => agentIco(mainAgent(ign), cls).replace(/alt="[^"]*"/, 'alt=""');
const plink = ign => `<a class="plink" href="#p-${P[ign].id}">${esc(ign)}</a>`;
const who = (ign, sub = '', cls = '') => `<span class="who">${avatar(ign, cls)}<span>${plink(ign)}${sub ? `<br><small class="muted">${sub}</small>` : ''}</span></span>`;
const stageName = g => g.stage === 'Finals' ? 'Grand final' : g.stage === 'Group' ? 'Group stage' : 'Playoffs';
const tipAttr = html => ` data-tip="${esc(html)}" tabindex="0"`;

function yearBar() {
  const opts = [['all', 'All time'], ...YEARS.map(y => [y, String(y)])];
  return `<div class="yearbar"><div class="wrap"><div class="bar">
    <div class="seg" role="group" aria-label="Year">${opts.map(([v, l]) =>
      `<button type="button" data-year="${v}" aria-pressed="${state.year === v}">${l}</button>`).join('')}</div>
    <span class="muted field">${state.year === 'all' ? `Every tournament, ${YEARS[0]} to ${LAST}` : `${EV[state.year].month} ${EV[state.year].day}, ${state.year}`}</span>
  </div></div></div>`;
}
const glossary = open => `<details class="gloss"${open ? ' open' : ''}><summary>What do these stats mean?</summary><dl>${GLOSS.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl></details>`;

/* ---------------- state ---------------- */
const state = {
  year: store.get('year', 'all'),
  lb: {sort: 'acs', dir: -1, q: '', min: 3, mode: 'avg', cols: 'simple'},
  pl: {q: '', sort: 'name'},
  ag: {sort: 'picks'},
  cmp: store.get('cmp', null),
};
if (state.year !== 'all' && !YEARS.includes(state.year)) state.year = 'all';
if (state.year !== 'all') state.lb.min = 1;
let after = [];      // functions to run once a view is in the page (charts)
let ro = null;       // ResizeObserver for the current chart

/* ================= HOME ================= */
function awards(year) {
  const list = playerStats(year);
  const minN = year === 'all' ? 5 : 2;
  const q = list.filter(s => s.n >= minN);
  const top = (arr, fn, fmt, extra, dir = -1) => arr.filter(s => fn(s) != null && !Number.isNaN(fn(s)))
    .sort(by(fn, dir)).slice(0, 4).map(s => ({ign: s.ign, val: fmt(fn(s), s), extra: extra?.(s)}));
  const per = k => s => s[k] / s.n;
  const out = [
    {t: 'Top fragger', why: 'Highest average combat score. The all-round difference maker.', list: top(q, s => s.acs, v => `${f0(v)} ACS`)},
    {t: 'Headhunter', why: 'Best headshot percentage. Aim for the head, every time.', list: top(q, s => s.hs, v => `${pct(v)} HS`)},
    {t: 'Winner winner', why: 'Best match win rate.', list: top(q, s => s.winPct + s.n / 1000, (v, s) => `${pct(s.winPct)} (${s.w}–${s.l})`)},
    {t: 'Door kicker', why: 'Most first bloods per match. First in, first kill.', list: top(q, per('fk'), v => `${f1(v)} / match`)},
    {t: 'Damage dealer', why: 'Most damage per round.', list: top(q, s => s.adr, v => `${f0(v)} ADR`)},
    {t: 'Team player', why: 'Most assists per match. Flashes, stuns, heals and setting up the frag.', list: top(q, per('a'), v => `${f1(v)} / match`)},
    {t: 'Mr. Reliable', why: 'Best KAST: useful in the most rounds, whether by kill, assist, survival or trade.', list: top(q, s => s.kast, v => `${pct(v)} KAST`)},
    {t: 'Spike carrier', why: 'Most spikes planted. Someone has to carry the bomb.', list: top(list, s => s.plants || null, v => plural(v, 'plant'))},
    {t: 'Defuse ninja', why: 'Most spikes defused.', list: top(list, s => s.defuses || null, v => plural(v, 'defuse'))},
    {t: 'Multi-kill machine', why: 'Most rounds with three or more kills.', list: top(list, s => s.mk || null, v => plural(v, 'multi-kill'))},
    {t: 'Ace club', why: 'Wiped out the whole enemy team alone.', list: top(list, s => s.aces || null, v => plural(v, 'ace'))},
    {t: 'Agent chameleon', why: 'Played the most different agents. Fills whatever the team needs.', list: top(list, s => s.nAgents + s.n / 1000, (v, s) => plural(s.nAgents, 'agent'))},
    {t: 'One-trick', why: 'Highest share of matches on a single agent. Comfort pick locked in.', list: top(q, s => s.agents[s.main] / s.n + s.n / 1000, (v, s) => `${pct(s.agents[s.main] / s.n)} on ${s.main}`)},
    {t: 'Kill feed regular', why: 'Most deaths per match. Spends a lot of time watching from the sky. Somebody has to bait.', list: top(q, per('d'), v => `${f1(v)} deaths / match`)},
  ];
  if (year === 'all') {
    out.splice(2, 0, {t: 'Ring collector', why: 'Most tournaments won.', list: top(list, s => s.titles ? s.titles + s.n / 1000 : null, (v, s) => plural(s.titles, 'title'))});
    out.push({t: 'Most improved', why: 'Biggest jump in average ACS from one tournament they played to their next.', list: mostImproved()});
  }
  out.push({t: 'Dynamic duo', why: 'Best win rate as teammates (at least ' + (year === 'all' ? 4 : 2) + ' matches together).', list: duos(year)});
  return out.filter(a => a.list.length);
}
function mostImproved() {
  const res = [];
  for (const s of playerStats('all')) {
    const ys = s.years.slice().sort();
    for (let i = 1; i < ys.length; i++) {
      const a = s.rows.filter(r => r.year === ys[i - 1]), b = s.rows.filter(r => r.year === ys[i]);
      if (a.length < 2 || b.length < 2) continue;
      const d = agg(b).acs - agg(a).acs;
      res.push({ign: s.ign, d, from: ys[i - 1], to: ys[i]});
    }
  }
  const best = {};
  for (const r of res) if (!best[r.ign] || r.d > best[r.ign].d) best[r.ign] = r;
  return Object.values(best).filter(r => r.d > 0).sort(by(r => r.d)).slice(0, 4)
    .map(r => ({ign: r.ign, val: `+${f0(r.d)} ACS`, extra: `${r.from} → ${r.to}`}));
}
function pairs(year) {
  const m = {};
  for (const g of D.games.filter(inYear(year))) {
    const rows = gameRows[g.id];
    for (const t of [g.a, g.b]) {
      const team = rows.filter(r => r.team === t).map(r => r.ign).sort();
      for (let i = 0; i < team.length; i++) for (let j = i + 1; j < team.length; j++) {
        const k = team[i] + '\u0000' + team[j];
        const p = (m[k] ||= {a: team[i], b: team[j], n: 0, w: 0});
        p.n++; if (g.winner === t) p.w++;
      }
    }
  }
  return Object.values(m);
}
function duos(year) {
  const min = year === 'all' ? 4 : 2;
  return pairs(year).filter(p => p.n >= min).sort((x, y) => (y.w / y.n - x.w / x.n) || (y.n - x.n)).slice(0, 4)
    .map(p => ({ign: p.a, ign2: p.b, val: `${p.w}–${p.n - p.w}`}));
}
function awardCard(a) {
  const [first, ...rest] = a.list;
  const name1 = first.ign2 ? `${plink(first.ign)} &amp; ${plink(first.ign2)}` : plink(first.ign);
  const ico = first.ign2 ? `${avatar(first.ign)}` : avatar(first.ign);
  return `<article class="award cut"><h3>${esc(a.t)}</h3><p class="why">${esc(a.why)}</p>
    <div class="top1">${ico}<div><b>${name1}</b><span class="val">${esc(first.val)}</span>${first.extra ? ` <span class="muted">${esc(first.extra)}</span>` : ''}</div></div>
    ${rest.length ? `<ol>${rest.map((r, i) => `<li><span>${i + 2}</span><span>${plink(r.ign)}${r.ign2 ? ` &amp; ${plink(r.ign2)}` : ''}</span><span class="num">${esc(r.val)}</span></li>`).join('')}</ol>` : ''}
  </article>`;
}
function funFacts() {
  const games = D.games, perf = D.perf, n = games.length;
  const kills = sum(perf, r => r.k);
  const secs = sum(games, g => g.secs || 0);
  const atkWins = games.filter(g => g.atkFirst === g.winner).length;
  const agentCount = {};
  for (const r of perf) if (r.agent) agentCount[r.agent] = (agentCount[r.agent] || 0) + 1;
  const [topAgent, topAgentN] = Object.entries(agentCount).sort((a, b) => b[1] - a[1])[0];
  const roleN = {};
  for (const r of perf) if (r.agent) roleN[ROLE[r.agent]] = (roleN[ROLE[r.agent]] || 0) + 1;
  const picks = sum(Object.values(roleN), v => v);
  const longest = games.slice().sort(by(g => g.secs))[0];
  const cb = comebacks()[0];
  const ot = games.filter(g => g.aFinal + g.bFinal > 24).length;
  const aces = perf.filter(r => r.aces > 0);
  const mapCount = {};
  for (const g of games) mapCount[g.map] = (mapCount[g.map] || 0) + 1;
  const [topMap, topMapN] = Object.entries(mapCount).sort((a, b) => b[1] - a[1])[0];
  const facts = [
    [f0(kills), `kills across ${n} matches and ${YEARS.length} tournaments.`],
    [mins(secs), 'of tournament Valorant played, not counting pauses and lobby time.'],
    [`${atkWins} of ${n}`, 'matches were won by the team that started on attack.'],
    [topAgent, `is the most-picked agent with ${topAgentN} picks. ${pct(roleN.Duelist / picks)} of all picks were duelists.`],
    [mins(longest.secs), `was the longest match: ${longest.year} ${stageName(longest).toLowerCase()} on ${longest.map}, ${Math.max(longest.aFinal, longest.bFinal)}–${Math.min(longest.aFinal, longest.bFinal)}.`],
  ];
  if (cb) facts.push([`${cb.deficit} down`, `at half time and still won: ${teamName(cb.g.year, cb.g.winner)} in ${cb.g.year} on ${cb.g.map}, the biggest comeback so far.`]);
  facts.push([String(ot), `match${ot === 1 ? '' : 'es'} went to overtime.`]);
  if (aces.length) facts.push([plural(sum(aces, r => r.aces), 'ace'), `ever. Hit by ${[...new Set(aces.map(r => r.ign))].map(plink).join(', ')}.`]);
  facts.push([topMap, `is the most-played map (${topMapN} times).`]);
  return facts;
}
function comebacks() {
  return D.games.map(g => {
    const wHalf = g.winner === g.a ? g.aHalf : g.bHalf, lHalf = g.winner === g.a ? g.bHalf : g.aHalf;
    return {g, deficit: lHalf - wHalf};
  }).filter(c => c.deficit > 0).sort(by(c => c.deficit));
}
function yearMVP(year) {
  return playerStats(year).filter(s => s.n >= 2).sort(by(s => s.acs))[0];
}
function finalOf(year) { return D.games.find(g => g.year === year && g.stage === 'Finals'); }
function scoreFor(g, t) { return t === g.a ? `${g.aFinal}–${g.bFinal}` : `${g.bFinal}–${g.aFinal}`; }

function home() {
  const e = EV[LAST], champ = e.winner, roster = ROSTER[`${LAST}|${champ}`] || [];
  const fin = finalOf(LAST);
  const lastStats = Object.fromEntries(playerStats(LAST).map(s => [s.ign, s]));
  const mvpTeam = roster.slice().sort(by(i => lastStats[i]?.acs || 0))[0];
  const totalKills = sum(D.perf, r => r.k);
  const hero = `<section class="hero"><div class="hero-in">
    <div>
      <h1>Valo Peeps <span>Tourney</span></h1>
      <p class="lede">${YEARS.length} years of five-stacks, clutches and trash talk. Every match, every frag and every bragging right since ${YEARS[0]}.</p>
      <div class="bar"><a class="btn" href="#leaderboard">See the leaderboard</a><a class="btn ghost" href="#players">Find yourself</a></div>
      <div class="kpis">
        <div><b>${YEARS.length}</b><span>Tournaments</span></div>
        <div><b>${D.games.length}</b><span>Matches</span></div>
        <div><b>${D.players.length}</b><span>Players</span></div>
        <div><b>${f0(totalKills)}</b><span>Kills</span></div>
      </div>
    </div>
    <aside class="champ cut">
      <span class="tag">Reigning champions · ${LAST}</span>
      <h2>${teamName(LAST, champ)}</h2>
      <p class="sub">Won the ${LAST} grand final ${fin ? `${scoreFor(fin, champ)} on ${esc(fin.map)}` : ''}</p>
      <div class="roster">${roster.map(i => `<a href="#p-${P[i].id}">${avatar(i)}<b>${esc(i)}</b>${i === mvpTeam ? '<span class="mvp">Team MVP</span>' : ''}<span class="num">${lastStats[i] ? f0(lastStats[i].acs) + ' ACS' : ''}</span></a>`).join('')}</div>
    </aside>
  </div></section>`;

  const years = YEARS.slice().reverse().map(y => {
    const ev = EV[y], f = finalOf(y), r = ROSTER[`${y}|${ev.winner}`] || [], mvp = yearMVP(y);
    return `<article class="yr cut">
      <div><span class="big">${y}</span></div>
      <div><b>${teamName(y, ev.winner)}</b> <span class="muted">· ${ev.month} ${ev.day}</span><div class="score">${f ? `Won the final ${scoreFor(f, ev.winner)} on ${esc(f.map)}` : ''}</div></div>
      <ul>${r.map(i => `<li>${avatar(i)}${plink(i)}</li>`).join('')}</ul>
      <div class="foot2">Tournament MVP: ${mvp ? `${plink(mvp.ign)} · ${f0(mvp.acs)} ACS` : '—'}</div>
    </article>`;
  }).join('');

  return `${hero}
  <section class="band"><div class="wrap">
    <div class="head"><div><h2>Hall of champions</h2><p>Every year's winning five, and the best performer of the whole tournament.</p></div><a class="link" href="#matches">All matches →</a></div>
    <div class="years">${years}</div>
  </div></section>
  <section class="band alt" id="awards">
    ${yearBar()}
    <div class="wrap">
      <div class="head"><div><h2>Awards</h2><p>${state.year === 'all' ? 'All-time awards. Players need at least 5 matches for the average-based ones.' : `Awards for ${state.year} only. Players need at least 2 matches that year for the average-based ones.`}</p></div></div>
      <div class="grid g3">${awards(state.year).map(awardCard).join('')}</div>
    </div>
  </section>
  <section class="band"><div class="wrap">
    <div class="head"><div><h2>Did you know?</h2><p>Fun numbers from all ${YEARS.length} tournaments.</p></div><a class="link" href="#records">All records →</a></div>
    <div class="facts">${funFacts().map(([b, p]) => `<div class="fact"><b>${esc(b)}</b><p>${p}</p></div>`).join('')}</div>
  </div></section>`;
}

/* ================= LEADERBOARD ================= */
const COLS = [
  {k: 'n', l: 'Matches', t: 'Matches played', f: f0, simple: 1},
  {k: 'winPct', l: 'Win %', t: 'Share of matches won', f: pct, simple: 1},
  {k: 'titles', l: 'Titles', t: 'Tournaments won', f: f0, simple: 1},
  {k: 'acs', l: 'ACS', t: 'Average combat score', f: f0, simple: 1},
  {k: 'kd', l: 'K/D', t: 'Kills per death', f: f2, simple: 1},
  {k: 'k', l: 'Kills', count: 1, simple: 1},
  {k: 'd', l: 'Deaths', count: 1, simple: 1, low: 1},
  {k: 'a', l: 'Assists', count: 1, simple: 1},
  {k: 'hs', l: 'HS%', t: 'Headshot percentage', f: pct, simple: 1},
  {k: 'pm', l: '+/−', t: 'Kills minus deaths', count: 1, signed: 1},
  {k: 'adr', l: 'ADR', t: 'Average damage per round', f: f0},
  {k: 'kast', l: 'KAST', t: 'Rounds with a kill, assist, survival or trade', f: pct},
  {k: 'fk', l: 'First bloods', count: 1},
  {k: 'fd', l: 'First deaths', count: 1, low: 1},
  {k: 'mk', l: 'Multi-kills', t: 'Rounds with 3+ kills', count: 1},
  {k: 'aces', l: 'Aces', count: 1},
  {k: 'plants', l: 'Plants', count: 1},
  {k: 'defuses', l: 'Defuses', count: 1},
];
const colVal = (s, c) => c.count && state.lb.mode === 'avg' ? s[c.k] / s.n : s[c.k];
function colFmt(v, c) {
  if (!c.count) return c.f(v);
  const txt = state.lb.mode === 'avg' ? f1(Math.abs(v)) : f0(Math.abs(v));
  return c.signed ? (v > 0 ? '+' : v < 0 ? '−' : '') + txt : txt;
}
function leaderboard() {
  const lb = state.lb;
  return `<div class="wrap pagehead"><h1>Leaderboard</h1><p>Everyone who has played, ranked. Tap a column to sort by it, and tap a name to open that player's page.</p></div>
  ${yearBar()}
  <div class="wrap">
    <div class="bar">
      <input type="search" id="lb-q" placeholder="Search players" value="${esc(lb.q)}" aria-label="Search players">
      <label class="field">Min. matches <select id="lb-min">${[1, 3, 5, 10].map(v => `<option value="${v}"${lb.min === v ? ' selected' : ''}>${v === 1 ? 'Any' : v + '+'}</option>`).join('')}</select></label>
      <label class="field">Sort by <select id="lb-sort">${COLS.map(c => `<option value="${c.k}"${lb.sort === c.k ? ' selected' : ''}>${c.l}</option>`).join('')}</select></label>
      <div class="seg" role="group" aria-label="Numbers shown"><button type="button" data-lbmode="avg" aria-pressed="${lb.mode === 'avg'}">Per match</button><button type="button" data-lbmode="total" aria-pressed="${lb.mode === 'total'}">Totals</button></div>
      <div class="seg" role="group" aria-label="Columns"><button type="button" data-lbcols="simple" aria-pressed="${lb.cols === 'simple'}">Key stats</button><button type="button" data-lbcols="all" aria-pressed="${lb.cols === 'all'}">All stats</button></div>
    </div>
    ${glossary(false)}
    <div id="lbt"></div>
  </div>`;
}
function fillLB() {
  const box = document.getElementById('lbt');
  if (!box) return;
  const lb = state.lb;
  const cols = COLS.filter(c => lb.cols === 'all' || c.simple);
  const sc = COLS.find(c => c.k === lb.sort) || COLS[3];
  const q = lb.q.trim().toLowerCase();
  const rows = playerStats(state.year).filter(s => s.n >= lb.min)
    .sort((a, b) => (colVal(b, sc) - colVal(a, sc)) * -lb.dir || b.n - a.n);
  const shown = rows.map((s, i) => [s, i + 1]).filter(([s]) => !q || s.ign.toLowerCase().includes(q));
  if (!shown.length) {
    box.innerHTML = `<div class="empty">${q ? 'No player matches that search.' : `Nobody has ${lb.min}+ matches ${state.year === 'all' ? 'yet' : 'in ' + state.year}. Try a lower minimum.`}</div>`;
    return;
  }
  box.innerHTML = `<div class="tablebox scroll"><table>
    <thead><tr><th class="rank l">#</th><th class="l name">Player</th>${cols.map(c => `<th${c.k === lb.sort ? ` aria-sort="${lb.dir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" data-sort="${c.k}" title="${esc(c.t || c.l)}">${c.l}</button></th>`).join('')}</tr></thead>
    <tbody>${shown.map(([s, rank]) => `<tr>
      <td class="rank l r${rank}">${rank}</td>
      <td class="l name">${who(s.ign, '', 's')}</td>
      ${cols.map(c => `<td class="num${c.k === lb.sort ? ' sorted' : ''}">${colFmt(colVal(s, c), c)}</td>`).join('')}
    </tr>`).join('')}</tbody></table></div>
    <p class="muted" style="margin-top:10px;font-size:14px">${shown.length} of ${rows.length} players shown${state.lb.mode === 'avg' ? '. Kills, deaths and other counts are per match.' : '. Counts are career totals.'}</p>`;
}

/* ================= PLAYERS ================= */
function players() {
  return `<div class="wrap pagehead"><h1>Players</h1><p>Everyone who has suckered themselves into the tourney. The bars show which years they played, gold for a title-winning year.</p></div>
  <div class="wrap">
    <div class="bar">
      <input type="search" id="pl-q" placeholder="Search players" value="${esc(state.pl.q)}" aria-label="Search players">
      <label class="field">Sort by <select id="pl-sort">
        ${[['name', 'Name'], ['n', 'Most matches'], ['acs', 'Highest ACS'], ['titles', 'Most titles'], ['winPct', 'Best win rate']].map(([v, l]) => `<option value="${v}"${state.pl.sort === v ? ' selected' : ''}>${l}</option>`).join('')}
      </select></label>
    </div>
    <div id="pgrid" class="grid g3"></div>
  </div>`;
}
function fillPlayers() {
  const box = document.getElementById('pgrid');
  if (!box) return;
  const q = state.pl.q.trim().toLowerCase(), k = state.pl.sort;
  let list = playerStats('all').filter(s => !q || s.ign.toLowerCase().includes(q));
  list = k === 'name' ? list.sort((a, b) => a.ign.localeCompare(b.ign, 'en', {sensitivity: 'base'})) : list.sort(by(s => s[k] + s.n / 1000));
  box.innerHTML = list.length ? list.map(s => `<a class="pcard" href="#p-${P[s.ign].id}">${avatar(s.ign)}<div>
    <b>${esc(s.ign)}</b>
    <div class="meta"><span>${plural(s.n, 'match').replace('matchs', 'matches')}</span><span>${f0(s.acs)} ACS</span><span>${pct(s.winPct)} wins</span>${s.titles ? `<span class="gold">${s.titles}× champ</span>` : ''}</div>
    <div class="dots" aria-label="Years played">${YEARS.map(y => `<i class="${isChamp(y, s.ign) && s.years.includes(y) ? 'ch' : s.years.includes(y) ? 'on' : ''}" title="${y}${s.years.includes(y) ? (isChamp(y, s.ign) ? ': champion' : ': played') : ': did not play'}"></i>`).join('')}</div>
  </div></a>`).join('') : '<div class="empty">No player matches that search.</div>';
}

/* ================= PLAYER PROFILE ================= */
function rankOf(ign, fn, dir = -1, min = 4) {
  const q = playerStats('all').filter(s => s.n >= min);
  if (!q.find(s => s.ign === ign)) return null;
  const sorted = q.slice().sort(by(fn, dir));
  return {r: sorted.findIndex(s => s.ign === ign) + 1, of: q.length};
}
const rankTxt = rk => rk ? `#${rk.r} of ${rk.of}` : '';
const rankCls = rk => !rk ? 'muted' : rk.r <= 3 ? 'gold' : rk.r <= rk.of / 3 ? 'good' : 'muted';
function profile(p) {
  const s = ALL[p.ign];
  if (!s) return `<div class="wrap pagehead"><h1>${esc(p.ign)}</h1><p>No matches recorded yet.</p></div>`;
  const rows = s.rows.slice().sort(by(perfOrd, 1));
  const badges = [];
  if (s.titles) badges.push(`<span class="tag gold">${s.titles}× champion</span>`);
  if (s.years.length === YEARS.length) badges.push('<span class="tag red">Played every year</span>');
  badges.push(`<span class="tag">Played ${s.years.sort().join(', ')}</span>`);
  if (s.main) badges.push(`<span class="tag">Main: ${esc(s.main)} · ${ROLE[s.main] || ''}</span>`);
  const rk = {acs: rankOf(p.ign, x => x.acs), kd: rankOf(p.ign, x => x.kd), hs: rankOf(p.ign, x => x.hs), win: rankOf(p.ign, x => x.winPct)};
  const tiles = [
    ['Matches', s.n, `${s.w} won · ${s.l} lost`, 'muted'],
    ['Win rate', pct(s.winPct), rankTxt(rk.win), rankCls(rk.win)],
    ['Avg ACS', f0(s.acs), rankTxt(rk.acs), rankCls(rk.acs)],
    ['K/D', f2(s.kd), rankTxt(rk.kd), rankCls(rk.kd)],
    ['Headshot %', pct(s.hs), rankTxt(rk.hs), rankCls(rk.hs)],
    ['Total kills', f0(s.k), `${f0(s.d)} deaths · ${f0(s.a)} assists`, 'muted'],
  ];

  const perYear = YEARS.filter(y => s.years.includes(y)).map(y => {
    const ys = agg(rows.filter(r => r.year === y)), t = TEAMOF[`${y}|${p.ign}`], pl = PLACE[`${y}|${t}`];
    return `<tr><td class="l name"><b>${y}</b></td><td class="l">${teamName(y, t)}</td><td class="l">${pl === 1 ? '<span class="tag gold">Champions</span>' : PLACE_NAME[pl] || ''}</td>
      <td class="num">${ys.n}</td><td class="num">${ys.w}–${ys.l}</td><td class="num">${f0(ys.acs)}</td><td class="num">${f2(ys.kd)}</td>
      <td class="num">${f1(ys.k / ys.n)} / ${f1(ys.d / ys.n)} / ${f1(ys.a / ys.n)}</td><td class="num">${pct(ys.hs)}</td><td class="l">${ys.main ? `<span class="who">${agentIco(ys.main, 's')}${esc(ys.main)}</span>` : ''}</td></tr>`;
  }).join('');

  const agents = Object.entries(s.agents).sort((a, b) => b[1] - a[1]).map(([a, n]) => {
    const ar = agg(rows.filter(r => (r.agent || 'Unknown') === a));
    return `<div class="row"><span class="lab">${agentIco(a, 's')}${esc(a)}</span>
      <span class="track"><span class="fill" style="width:${n / s.n * 100}%"></span></span>
      <span class="num">${plural(n, 'match').replace('matchs', 'matches')} · ${pct(ar.winPct)} wins · ${f0(ar.acs)} ACS</span></div>`;
  }).join('');

  const best = rows.slice().sort(by(r => r.acs))[0];
  const mostK = rows.slice().sort(by(r => r.k))[0];
  const moments = [
    ['Best match', best, `${f0(best.acs)} ACS`],
    ['Most kills', mostK, `${mostK.k} kills`],
    ...rows.filter(r => r.aces).map(r => ['Ace!', r, plural(r.aces, 'ace')]),
  ].map(([t, r, v]) => {
    const g = G[r.g];
    return `<a class="rec cut" style="display:block;text-decoration:none" href="#m-${g.id}"><h3>${t}</h3><div class="first">${agentIco(r.agent, 'l')}<div><b>${g.year} ${stageName(g)}</b><small>${esc(g.map)} · ${r.k}/${r.d}/${r.a} · ${r.win ? '<span class="W">Win</span>' : '<span class="L">Loss</span>'}</small></div><span class="val">${v}</span></div></a>`;
  }).join('');

  const mates = pairs('all').filter(x => x.a === p.ign || x.b === p.ign).map(x => ({ign: x.a === p.ign ? x.b : x.a, n: x.n, w: x.w}))
    .sort((a, b) => b.n - a.n || b.w - a.w).slice(0, 6);

  const hist = rows.slice().reverse().map(r => {
    const g = G[r.g], t = r.team, my = t === g.a ? g.aFinal : g.bFinal, op = t === g.a ? g.bFinal : g.aFinal;
    return `<tr><td class="l name"><a class="plink" href="#m-${g.id}">${g.year} · ${stageName(g)}</a></td><td class="l">${esc(g.map)}</td>
      <td class="l"><span class="who">${agentIco(r.agent, 's')}${esc(r.agent || 'Unknown')}</span></td>
      <td class="l ${r.win ? 'W' : 'L'}">${r.win ? 'Win' : 'Loss'} ${my}–${op}</td>
      <td class="num">${r.k}/${r.d}/${r.a}</td><td class="num">${f0(r.acs)}</td><td class="num">${pct(r.hs)}</td></tr>`;
  }).join('');

  after.push(() => drawACS(document.getElementById('acs-chart'), rows));
  return `<div class="wrap"><div class="prof">${avatar(p.ign, 'xl')}<div><h1>${esc(p.ign)}</h1><div class="badges">${badges.join('')}</div></div></div>
    <div class="tiles">${tiles.map(([l, v, sub, cls]) => `<div class="tile"><span>${l}</span><b>${v}</b>${sub ? `<small class="${cls || 'good'}">${sub}</small>` : ''}</div>`).join('')}</div>
    <p class="muted" style="font-size:14px;margin-top:8px">Rankings are all-time among players with at least 4 matches.</p>
  </div>
  <section class="band"><div class="wrap">
    <div class="head"><div><h2>Every match, by ACS</h2><p>Each bar is one match, oldest on the left. Hover or tap a bar for details.</p></div></div>
    <div class="legend"><span><i style="background:var(--win)"></i>Win</span><span><i style="background:var(--red)"></i>Loss</span><span><i style="background:none;border-top:2px dashed var(--ink);height:0;width:16px"></i>Their average</span></div>
    <div class="chart panel" style="padding:16px 12px 8px"><svg id="acs-chart" role="img" aria-label="ACS for each match"></svg></div>
  </div></section>
  <section class="band alt"><div class="wrap">
    <div class="head"><div><h2>Year by year</h2></div></div>
    <div class="tablebox scroll"><table><thead><tr><th class="l name">Year</th><th class="l">Team</th><th class="l">Finish</th><th>Matches</th><th>W–L</th><th>ACS</th><th>K/D</th><th>K / D / A per match</th><th>HS%</th><th class="l">Main agent</th></tr></thead><tbody>${perYear}</tbody></table></div>
  </div></section>
  <section class="band"><div class="wrap grid g2">
    <div><div class="head"><div><h2>Agents</h2><p>${plural(s.nAgents, 'different agent')} played.</p></div></div><div class="rows">${agents}</div></div>
    <div><div class="head"><div><h2>Favourite teammates</h2><p>Who they've shared a team with the most.</p></div></div>
      <div class="rows">${mates.map(m => `<div class="row"><span class="lab">${who(m.ign, '', 's')}</span><span class="track"><span class="fill win" style="width:${m.w / m.n * 100}%"></span></span><span class="num">${m.w}–${m.n - m.w} together</span></div>`).join('')}</div>
      <p class="muted" style="font-size:14px;margin-top:10px">The green bar is the win rate together. <a class="link" href="#compare" data-cmp="${P[p.ign].id}">Compare ${esc(p.ign)} with someone →</a></p>
    </div>
  </div></section>
  <section class="band alt"><div class="wrap">
    <div class="head"><div><h2>Highlights</h2></div></div>
    <div class="grid g3">${moments}</div>
  </div></section>
  <section class="band"><div class="wrap">
    <div class="head"><div><h2>Match history</h2><p>Newest first. Tap a match to see the full scoreboard.</p></div></div>
    <div class="tablebox scroll"><table><thead><tr><th class="l name">Match</th><th class="l">Map</th><th class="l">Agent</th><th class="l">Result</th><th>K/D/A</th><th>ACS</th><th>HS%</th></tr></thead><tbody>${hist}</tbody></table></div>
  </div></section>`;
}
function drawACS(svg, rows) {
  if (!svg) return;
  const avg = sum(rows, r => r.acs) / rows.length;
  const draw = () => {
    const W = svg.clientWidth || 600, H = 260, L = 34, B = 26, T = 8;
    const max = Math.max(400, ...rows.map(r => r.acs));
    const y = v => T + (H - T - B) * (1 - v / max);
    const step = (W - L) / rows.length, bw = Math.max(3, Math.min(36, step - 3));
    let out = '';
    for (let v = 0; v <= max; v += 100) out += `<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    let prevYear = null;
    rows.forEach((r, i) => {
      const g = G[r.g], x = L + i * step + (step - bw) / 2, h = Math.max(2, y(0) - y(r.acs));
      if (g.year !== prevYear) {
        out += `<text class="ax" x="${L + i * step + 2}" y="${H - 6}">${g.year}</text>`;
        if (prevYear) out += `<line class="gl" x1="${L + i * step}" x2="${L + i * step}" y1="${T}" y2="${H - B}" stroke-dasharray="2 3"/>`;
        prevYear = g.year;
      }
      const t = `<b>${g.year} ${stageName(g)}</b><br>${esc(g.map)} · ${esc(r.agent || 'Unknown')}<br>${f0(r.acs)} ACS · ${r.k}/${r.d}/${r.a}<br>${r.win ? 'Win' : 'Loss'}`;
      out += `<rect x="${x}" y="${y(0) - h}" width="${bw}" height="${h}" rx="2" fill="${r.win ? 'var(--win)' : 'var(--red)'}"${tipAttr(t)}/>`;
    });
    out += `<line x1="${L}" x2="${W}" y1="${y(avg)}" y2="${y(avg)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="6 4"/>`;
    out += `<text class="ax" x="${W}" y="${y(avg) - 6}" text-anchor="end" style="fill:var(--ink)">avg ${f0(avg)}</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  };
  draw();
  ro = new ResizeObserver(draw);
  ro.observe(svg);
}

/* ================= MATCHES ================= */
function matchCard(g) {
  const ra = ROSTER[`${g.year}|${g.a}`] || [], rb = ROSTER[`${g.year}|${g.b}`] || [];
  const aw = g.winner === g.a;
  return `<a class="mcard cut" href="#m-${g.id}">
    <div class="mapb" style="background-image:url('${mapSrc(g.map)}')"><span class="tag ${g.stage === 'Finals' ? 'gold' : 'red'}">${stageName(g)}</span><span class="len">${g.secs ? mins(g.secs) : ''}</span><span>${esc(g.map)}</span></div>
    <div class="vs">
      <div class="t ${aw ? 'won' : 'lost'}">${teamName(g.year, g.a)}<small>${ra.map(esc).join(' · ')}</small></div>
      <div class="sc"><span class="${aw ? 'won' : 'lost'}">${g.aFinal}</span> – <span class="${aw ? 'lost' : 'won'}">${g.bFinal}</span></div>
      <div class="t ${aw ? 'lost' : 'won'}">${teamName(g.year, g.b)}<small>${rb.map(esc).join(' · ')}</small></div>
    </div></a>`;
}
function matches() {
  const blocks = YEARS.slice().reverse().map(y => {
    const ev = EV[y], gs = D.games.filter(g => g.year === y), mvp = yearMVP(y);
    return `<section><div class="yearhead"><h2>${y}</h2><p>${ev.month} ${ev.day} · Won by <b>${teamName(y, ev.winner)}</b>${mvp ? ` · MVP ${plink(mvp.ign)} (${f0(mvp.acs)} ACS)` : ''}</p></div>
      <div class="grid g3">${gs.map(matchCard).join('')}</div></section>`;
  }).join('');
  return `<div class="wrap pagehead"><h1>Matches</h1><p>Four teams, six matches a year: two group games, a playoff bracket, then the grand final. Tap any match for the full scoreboard.</p></div>
  <div class="wrap">${blocks}</div>`;
}
function scoreboard(g, team, mvp) {
  const rows = gameRows[g.id].filter(r => r.team === team).sort(by(r => r.acs));
  const won = g.winner === team, score = scoreFor(g, team);
  return `<div class="sb"><h3><span class="tag ${won ? 'win' : 'red'}">${won ? 'Victory' : 'Defeat'}</span>${teamName(g.year, team)} <span class="muted num">${score}</span></h3>
  <div class="tablebox scroll"><table><thead><tr><th class="l name">Player</th><th title="Average combat score">ACS</th><th>K</th><th>D</th><th>A</th><th title="Kills minus deaths">+/−</th><th>K/D</th><th title="Average damage per round">ADR</th><th>HS%</th><th title="Rounds with a kill, assist, survival or trade">KAST</th><th title="First kills of a round">First bloods</th><th title="Rounds with 3+ kills">Multi-kills</th><th>Plants</th><th>Defuses</th></tr></thead>
  <tbody>${rows.map((r, i) => `<tr><td class="l name"><span class="who">${agentIco(r.agent, 's')}<span>${plink(r.ign)}${r.ign === mvp ? '<span class="star">MATCH MVP</span>' : i === 0 ? '<span class="star">TEAM MVP</span>' : ''}${r.aces ? `<span class="star">${r.aces > 1 ? r.aces + ' ACES' : 'ACE'}</span>` : ''}<br><small class="muted">${esc(r.agent || 'Unknown')}</small></span></span></td>
    <td class="num">${f0(r.acs)}</td><td class="num">${r.k}</td><td class="num">${r.d}</td><td class="num">${r.a}</td><td class="num ${r.k - r.d >= 0 ? 'W' : 'L'}">${sgn(r.k - r.d)}</td><td class="num">${f2(r.k / Math.max(1, r.d))}</td>
    <td class="num">${f0(r.adr)}</td><td class="num">${pct(r.hs)}</td><td class="num">${pct(r.kast)}</td><td class="num">${r.fk}</td><td class="num">${r.mk}</td><td class="num">${r.plants}</td><td class="num">${r.defuses}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function match(g) {
  const ev = EV[g.year], aw = g.winner === g.a;
  const mvp = gameRows[g.id].slice().sort(by(r => r.acs))[0]?.ign;
  const ra = ROSTER[`${g.year}|${g.a}`] || [], rb = ROSTER[`${g.year}|${g.b}`] || [];
  const ot = g.aFinal + g.bFinal > 24;
  const sameYear = D.games.filter(x => x.year === g.year);
  const idx = sameYear.indexOf(g), prev = sameYear[idx - 1], next = sameYear[idx + 1];
  return `<section class="mhead" style="background-image:url('${mapSrc(g.map)}')"><div class="wrap">
    <div class="bar" style="margin:0"><a class="link" href="#matches" style="color:#fff">← All matches</a></div>
    <p style="margin-top:14px"><span class="tag ${g.stage === 'Finals' ? 'gold' : 'red'}">${stageName(g)}</span> &nbsp;${g.year} · Match ${g.seq} of ${sameYear.length} · ${ev.month} ${ev.day}</p>
    <h1 style="margin-top:8px">${esc(g.map)}</h1>
    <div class="vs">
      <div class="t ${aw ? 'won' : 'lost'}">${teamName(g.year, g.a)}<small>${ra.map(esc).join(' · ')}</small></div>
      <div class="sc"><span class="${aw ? 'won' : 'lost'}">${g.aFinal}</span> – <span class="${aw ? 'lost' : 'won'}">${g.bFinal}</span></div>
      <div class="t ${aw ? 'lost' : 'won'}">${teamName(g.year, g.b)}<small>${rb.map(esc).join(' · ')}</small></div>
    </div>
    <div class="halves"><span>Half time ${g.aHalf}–${g.bHalf}</span><span>Second half ${g.aFinal - g.aHalf}–${g.bFinal - g.bHalf}</span><span>${teamName(g.year, g.atkFirst)} started on attack</span>${g.secs ? `<span>${mins(g.secs)}</span>` : ''}${ot ? '<span style="color:var(--gold)">Overtime</span>' : ''}</div>
    ${g.tracker ? `<p><a class="link" style="color:#fff" href="${esc(g.tracker)}" target="_blank" rel="noopener">Full round-by-round on tracker.gg ↗</a></p>` : ''}
  </div></section>
  <div class="wrap">
    ${scoreboard(g, g.winner, mvp)}
    ${scoreboard(g, g.winner === g.a ? g.b : g.a, mvp)}
    <div class="bar" style="margin-top:24px;justify-content:space-between">
      ${prev ? `<a class="btn ghost" href="#m-${prev.id}">← ${stageName(prev)}: ${esc(prev.map)}</a>` : '<span></span>'}
      ${next ? `<a class="btn ghost" href="#m-${next.id}">${stageName(next)}: ${esc(next.map)} →</a>` : ''}
    </div>
    <div style="margin-top:24px">${glossary(false)}</div>
  </div>`;
}

/* ================= AGENTS & MAPS ================= */
function agentsView() {
  const rows = D.perf.filter(inYear(state.year));
  const total = rows.length;
  const groups = {};
  for (const r of rows) if (r.agent) (groups[r.agent] ||= []).push(r);
  const list = Object.entries(groups).map(([a, rs]) => {
    const s = agg(rs);
    const byP = {};
    for (const r of rs) byP[r.ign] = (byP[r.ign] || 0) + 1;
    const fan = Object.entries(byP).sort((x, y) => y[1] - x[1])[0];
    const best = rs.slice().sort(by(r => r.acs))[0];
    return {a, s, fan, best, players: Object.keys(byP).length};
  });
  const k = state.ag.sort;
  list.sort(k === 'win' ? by(x => x.s.winPct + x.s.n / 1000) : k === 'acs' ? by(x => x.s.acs) : k === 'name' ? (x, y) => x.a.localeCompare(y.a) : by(x => x.s.n + x.s.winPct / 10));
  const roleN = {};
  for (const r of rows) if (r.agent) roleN[ROLE[r.agent]] = (roleN[ROLE[r.agent]] || 0) + 1;
  const roleTot = sum(Object.values(roleN), v => v) || 1;
  const roleWin = role => { const rs = rows.filter(r => ROLE[r.agent] === role); return rs.length ? sum(rs, r => r.win) / rs.length : 0; };

  const games = D.games.filter(inYear(state.year));
  const maps = {};
  for (const g of games) (maps[g.map] ||= []).push(g);
  const mapCards = Object.entries(maps).sort((a, b) => b[1].length - a[1].length).map(([m, gs]) => {
    const atk = gs.filter(g => g.atkFirst === g.winner).length;
    const mrows = D.perf.filter(r => gs.some(g => g.id === r.g));
    const ps = {};
    for (const r of mrows) (ps[r.ign] ||= []).push(r);
    const star = Object.entries(ps).filter(([, rs]) => rs.length >= 2).map(([i, rs]) => [i, agg(rs).acs]).sort((a, b) => b[1] - a[1])[0];
    const topAg = Object.entries(agg(mrows).agents).filter(([a]) => a !== 'Unknown').sort((a, b) => b[1] - a[1])[0];
    return `<article class="mapcard cut"><div class="mapb" style="background-image:url('${mapSrc(m)}')"><span>${esc(m)}</span></div><dl>
      <dt>Times played</dt><dd>${gs.length}</dd>
      <dt>Won by the team attacking first</dt><dd>${atk} of ${gs.length}</dd>
      <dt>Average length</dt><dd>${mins(sum(gs, g => g.secs || 0) / gs.length)}</dd>
      <dt>Average rounds</dt><dd>${f1(sum(gs, g => g.aFinal + g.bFinal) / gs.length)}</dd>
      <dt>Most-picked agent</dt><dd>${topAg ? `${esc(topAg[0])} (${topAg[1]})` : '—'}</dd>
      <dt>Map specialist</dt><dd>${star ? `${plink(star[0])} · ${f0(star[1])} ACS` : '<span class="muted">needs 2+ games</span>'}</dd>
    </dl></article>`;
  }).join('');

  return `<div class="wrap pagehead"><h1>Agents &amp; maps</h1><p>Who the crew picks, what wins, and where. Switch years to see how the meta changed.</p></div>
  ${yearBar()}
  <div class="wrap">
    <div class="head"><div><h2>Roles</h2><p>Share of all ${total} picks by role, with each role's win rate.</p></div></div>
    <div class="rows">${ROLES.map(r => `<div class="row"><span class="lab"><b>${r}s</b></span><span class="track"><span class="fill" style="width:${(roleN[r] || 0) / roleTot * 100}%"></span></span><span class="num">${pct((roleN[r] || 0) / roleTot)} of picks · ${pct(roleWin(r))} W</span></div>`).join('')}</div>

    <div class="head" style="margin-top:48px"><div><h2>Agents</h2><p>${list.length} agents played${state.year === 'all' ? '' : ' in ' + state.year}. Pick rate is the share of all player slots.</p></div>
      <label class="field">Sort by <select id="ag-sort">${[['picks', 'Most picked'], ['win', 'Best win rate'], ['acs', 'Highest ACS'], ['name', 'Name']].map(([v, l]) => `<option value="${v}"${k === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="grid g3">${list.map(x => `<article class="acard cut">${agentIco(x.a, 'l')}
      <b>${esc(x.a)}</b><span class="meta">${ROLE[x.a] || ''} · played by ${plural(x.players, 'player')}</span>
      <div class="stats"><span>Picks</span> ${x.s.n} (${pct(x.s.n / total)}) <span>Win</span> ${pct(x.s.winPct)} <span>ACS</span> ${f0(x.s.acs)}</div>
      <div class="foot3">Biggest fan: ${plink(x.fan[0])} (${x.fan[1]})<br>Best game: ${plink(x.best.ign)}, ${f0(x.best.acs)} ACS in ${G[x.best.g].year}</div>
    </article>`).join('')}</div>

    <div class="head" style="margin-top:48px"><div><h2>Maps</h2><p>Every map played${state.year === 'all' ? '' : ' in ' + state.year}. The map specialist has the best average ACS there, with at least 2 games on it.</p></div></div>
    <div class="grid g3">${mapCards}</div>
  </div>`;
}

/* ================= RECORDS ================= */
function recCard(title, items, valFn, subFn) {
  if (!items.length) return '';
  const [a, ...rest] = items;
  const g = G[a.g];
  return `<article class="rec cut"><h3>${title}</h3>
    <div class="first">${agentIco(a.agent, 'l')}<div><b>${plink(a.ign)}</b><small>${subFn ? subFn(a) : `<a class="plink" href="#m-${g.id}">${g.year} ${stageName(g).toLowerCase()} · ${esc(g.map)}</a>`}</small></div><span class="val">${valFn(a)}</span></div>
    <ol>${rest.map((r, i) => { const gg = G[r.g]; return `<li><span>${i + 2}</span><span>${plink(r.ign)} <small>${subFn ? subFn(r) : `<a class="plink" href="#m-${gg.id}">${gg.year} · ${esc(gg.map)}</a>`}</small></span><span class="num">${valFn(r)}</span></li>`; }).join('')}</ol></article>`;
}
function records() {
  const rows = D.perf.filter(inYear(state.year));
  const top = (fn, filter = () => true, dir = -1) => rows.filter(filter).sort((a, b) => (fn(a) - fn(b)) * dir || b.acs - a.acs).slice(0, 5);
  const single = [
    ['Most kills', top(r => r.k), r => r.k],
    ['Highest ACS', top(r => r.acs), r => f0(r.acs)],
    ['Best K/D', top(r => r.k / Math.max(1, r.d), r => r.k >= 10), r => f1(r.k / Math.max(1, r.d))],
    ['Most assists', top(r => r.a), r => r.a],
    ['Highest damage per round', top(r => r.adr), r => f0(r.adr)],
    ['Best headshot %', top(r => r.hs, r => r.k >= 10), r => pct(r.hs)],
    ['Most first bloods', top(r => r.fk), r => r.fk],
    ['Most multi-kills', top(r => r.mk, r => r.mk > 0), r => r.mk],
    ['Most plants', top(r => r.plants, r => r.plants > 0), r => r.plants],
    ['Most deaths', top(r => r.d), r => r.d],
    ['Fewest deaths', top(r => r.d, () => true, 1), r => r.d],
    ['Perfect KAST', top(r => r.kast), r => pct(r.kast)],
  ];
  const ps = playerStats(state.year);
  const career = (t, fn, fmt = f0) => {
    const l = ps.slice().sort(by(fn)).slice(0, 5).filter(s => fn(s) > 0);
    if (!l.length) return '';
    return `<article class="rec cut"><h3>${t}</h3><div class="first">${avatar(l[0].ign, 'l')}<div><b>${plink(l[0].ign)}</b><small>${plural(l[0].n, 'match').replace('matchs', 'matches')}</small></div><span class="val">${fmt(fn(l[0]))}</span></div>
      <ol>${l.slice(1).map((s, i) => `<li><span>${i + 2}</span><span>${plink(s.ign)}</span><span class="num">${fmt(fn(s))}</span></li>`).join('')}</ol></article>`;
  };
  const games = D.games.filter(inYear(state.year));
  const gLine = (g, extra) => `<li><span></span><span><a class="plink" href="#m-${g.id}">${g.year} ${stageName(g).toLowerCase()} · ${esc(g.map)}</a> <small>${teamName(g.year, g.a)} ${g.aFinal}–${g.bFinal} ${teamName(g.year, g.b)}</small></span><span class="num">${extra}</span></li>`;
  const gCard = (t, list, val, note) => list.length ? `<article class="rec cut"><h3>${t}</h3>${note ? `<p class="muted" style="font-size:14px;margin-top:-6px">${note}</p>` : ''}<ol style="margin:0">${list.map(g => gLine(g, val(g))).join('')}</ol></article>` : '';
  const killsIn = g => sum(gameRows[g.id], r => r.k);
  const cbs = comebacks().filter(c => state.year === 'all' || c.g.year === state.year).slice(0, 5);
  // Ace club: players ranked by total aces (one match can hold more than one), with every match they aced in.
  const aceBy = {};
  for (const r of rows.filter(r => r.aces > 0).sort(by(perfOrd, 1))) (aceBy[r.ign] ||= []).push(r);
  const aceList = Object.entries(aceBy).map(([ign, rs]) => ({ign, rs, n: sum(rs, r => r.aces)}))
    .sort((a, b) => b.n - a.n || a.ign.localeCompare(b.ign, 'en', {sensitivity: 'base'}));
  aceList.forEach((x, i) => { x.rank = i && x.n === aceList[i - 1].n ? aceList[i - 1].rank : i + 1; });
  const aceTotal = sum(aceList, x => x.n);
  const aceRow = x => `<li class="cut">
      <span class="rank r${x.rank}">${x.rank}</span>
      <span class="who">${avatar(x.ign, 'l')}<span>${plink(x.ign)}<br><small class="muted">${x.rs.length === 1 ? 'in 1 match' : `across ${x.rs.length} matches`}</small></span></span>
      <span class="acen"><b>${x.n}</b>${x.n === 1 ? 'ace' : 'aces'}</span>
      <span class="acegames">${x.rs.map(r => { const g = G[r.g]; return `<a href="#m-${g.id}">${agentIco(r.agent, 's')}<span>${g.year} ${stageName(g)} · ${esc(g.map)}</span>${r.aces > 1 ? `<b>×${r.aces}</b>` : ''}</a>`; }).join('')}</span>
    </li>`;

  return `<div class="wrap pagehead"><h1>Records</h1><p>The best (and worst) single performances, career highs and the wildest matches.</p></div>
  ${yearBar()}
  <div class="wrap">
    <div class="head"><div><h2>Single-match records</h2><p>Best individual games. K/D and headshot records need at least 10 kills.</p></div></div>
    <div class="grid g3">${single.map(([t, l, v]) => recCard(t, l, v)).join('')}</div>

    <div class="head" style="margin-top:48px"><div><h2>Career totals</h2><p>${state.year === 'all' ? 'Added up across every tournament.' : `Totals for ${state.year}.`}</p></div></div>
    <div class="grid g3">
      ${career('Most matches', s => s.n)}
      ${career('Most kills', s => s.k)}
      ${career('Most assists', s => s.a)}
      ${career('Most first bloods', s => s.fk)}
      ${career('Most multi-kills', s => s.mk)}
      ${career('Most deaths', s => s.d)}
    </div>

    <div class="head" style="margin-top:48px"><div><h2>Match records</h2></div></div>
    <div class="grid g3">
      ${gCard('Longest matches', games.slice().sort(by(g => g.secs)).slice(0, 5), g => mins(g.secs))}
      ${gCard('Quickest matches', games.slice().sort(by(g => g.secs, 1)).slice(0, 5), g => mins(g.secs))}
      ${gCard('Biggest blowouts', games.slice().sort((a, b) => Math.abs(b.aFinal - b.bFinal) - Math.abs(a.aFinal - a.bFinal) || a.secs - b.secs).slice(0, 5), g => `by ${Math.abs(g.aFinal - g.bFinal)}`)}
      ${gCard('Closest matches', games.slice().sort((a, b) => Math.abs(a.aFinal - a.bFinal) - Math.abs(b.aFinal - b.bFinal) || (b.aFinal + b.bFinal) - (a.aFinal + a.bFinal)).slice(0, 5), g => `${g.aFinal + g.bFinal} rounds`)}
      ${gCard('Biggest comebacks', cbs.map(c => c.g), g => `${comebacks().find(c => c.g === g).deficit} down`, 'Teams that were behind at half time and still won.')}
      ${gCard('Bloodiest matches', games.slice().sort(by(killsIn)).slice(0, 5), g => `${killsIn(g)} kills`)}
    </div>

    <div class="head" style="margin-top:48px"><div><h2>Ace club</h2><p>Killing the whole enemy team alone.${aceTotal ? ` ${plural(aceTotal, 'ace')} ${state.year === 'all' ? 'so far' : 'in ' + state.year}, ranked by who has the most. Tap a match to see its scoreboard.` : ''}</p></div></div>
    ${aceList.length ? `<ol class="aceboard">${aceList.map(aceRow).join('')}</ol>` : '<div class="empty">No aces this year. Maybe next time.</div>'}
  </div>`;
}

/* ================= COMPARE ================= */
const CMP = [
  ['Matches', s => s.n, f0],
  ['Win %', s => s.winPct, pct],
  ['Titles', s => s.titles, f0],
  ['ACS', s => s.acs, f0],
  ['K/D', s => s.kd, f2],
  ['Kills / match', s => s.k / s.n, f1],
  ['Deaths / match', s => s.d / s.n, f1, 1],
  ['Assists / match', s => s.a / s.n, f1],
  ['Headshot %', s => s.hs, pct],
  ['Damage / round', s => s.adr, f0],
  ['KAST', s => s.kast, pct],
  ['First bloods / match', s => s.fk / s.n, f1],
  ['Multi-kills', s => s.mk, f0],
  ['Aces', s => s.aces, f0],
  ['Plants', s => s.plants, f0],
  ['Defuses', s => s.defuses, f0],
];
function compare() {
  const all = playerStats('all').slice().sort((a, b) => a.ign.localeCompare(b.ign, 'en', {sensitivity: 'base'}));
  if (!state.cmp || !PID[state.cmp[0]] || !PID[state.cmp[1]]) {
    const t = playerStats('all').filter(s => s.n >= 5).sort(by(s => s.acs));
    state.cmp = [P[t[0].ign].id, P[t[1].ign].id];
  }
  const [ia, ib] = state.cmp.map(id => PID[id].ign);
  const opts = sel => all.map(s => `<option value="${P[s.ign].id}"${s.ign === sel ? ' selected' : ''}>${esc(s.ign)}</option>`).join('');
  const ps = Object.fromEntries(playerStats(state.year).map(s => [s.ign, s]));
  const A = ps[ia], B = ps[ib];
  let body;
  if (ia === ib) body = '<div class="empty">Pick two different players.</div>';
  else if (!A || !B) body = `<div class="empty">${esc(!A ? ia : ib)} didn't play in ${state.year}. Pick another year or player.</div>`;
  else {
    let wa = 0, wb = 0;
    const rows = CMP.map(([l, fn, fmt, low]) => {
      const va = fn(A), vb = fn(B), mx = Math.max(va, vb) || 1;
      const better = va === vb ? 0 : (va > vb) !== !!low ? 1 : 2;
      if (better === 1) wa++; if (better === 2) wb++;
      return `<div class="crow"><span class="track left"><span class="fill ${better === 1 ? '' : 'b'}" style="width:${va / mx * 100}%"></span></span>
        <span class="v ${better === 1 ? 'best' : ''}">${fmt(va)}</span><span class="lab">${l}${low ? '<br><small>(lower is better)</small>' : ''}</span><span class="v ${better === 2 ? 'best' : ''}">${fmt(vb)}</span>
        <span class="track"><span class="fill ${better === 2 ? '' : 'b'}" style="width:${vb / mx * 100}%"></span></span></div>`;
    }).join('');
    // Head to head
    const gamesA = new Map(D.perf.filter(r => r.ign === ia && inYear(state.year)(r)).map(r => [r.g, r]));
    const shared = D.perf.filter(r => r.ign === ib && gamesA.has(r.g)).map(r => ({g: G[r.g], a: gamesA.get(r.g), b: r}));
    const vs = shared.filter(x => x.a.team !== x.b.team), tog = shared.filter(x => x.a.team === x.b.team);
    const vsA = vs.filter(x => x.a.win).length, togW = tog.filter(x => x.a.win).length;
    const line = x => `<li><span></span><span><a class="plink" href="#m-${x.g.id}">${x.g.year} ${stageName(x.g).toLowerCase()} · ${esc(x.g.map)}</a> <small>${f0(x.a.acs)} vs ${f0(x.b.acs)} ACS</small></span><span class="num ${x.a.win ? 'W' : 'L'}">${x.a.team === x.b.team ? (x.a.win ? 'Won' : 'Lost') : (x.a.win ? esc(ia) : esc(ib)) + ' won'}</span></li>`;
    body = `<div class="cmp-heads">
        <div class="who">${avatar(ia, 'l')}<div><b>${esc(ia)}</b><small>${wa} stat${wa === 1 ? '' : 's'} won</small></div></div>
        <div class="who">${avatar(ib, 'l')}<div><b>${esc(ib)}</b><small>${wb} stat${wb === 1 ? '' : 's'} won</small></div></div>
      </div>
      <div class="cmp">${rows}</div>
      <div class="h2h">
        <article class="rec cut"><h3>Head to head</h3>${vs.length ? `<p><b class="big" style="font-size:40px">${vsA}–${vs.length - vsA}</b><br><span class="muted">${esc(ia)}'s record against ${esc(ib)}</span></p><ol>${vs.map(line).join('')}</ol>` : '<p class="muted">Never played against each other.</p>'}</article>
        <article class="rec cut"><h3>As teammates</h3>${tog.length ? `<p><b class="big" style="font-size:40px">${togW}–${tog.length - togW}</b><br><span class="muted">Their record on the same team</span></p><ol>${tog.map(line).join('')}</ol>` : '<p class="muted">Never on the same team.</p>'}</article>
      </div>`;
  }
  return `<div class="wrap pagehead"><h1>Compare</h1><p>Put two players side by side and settle the argument. The highlighted number wins each stat.</p></div>
  ${yearBar()}
  <div class="wrap">
    <div class="cmp-pick">
      <select id="cmp-a" aria-label="First player">${opts(ia)}</select>
      <span class="vsx">VS</span>
      <select id="cmp-b" aria-label="Second player">${opts(ib)}</select>
    </div>
    ${body}
  </div>`;
}

/* ================= ROUTER ================= */
const VIEWS = {home, leaderboard, players, matches, agents: agentsView, records, compare};
const TITLES = {home: 'Home', leaderboard: 'Leaderboard', players: 'Players', matches: 'Matches', agents: 'Agents & maps', records: 'Records', compare: 'Compare'};
let current = null;
function render(keepScroll) {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  let html, nav = h, title;
  ro?.disconnect(); ro = null; after = [];
  if (h.startsWith('p-') && PID[h.slice(2)]) { const p = PID[h.slice(2)]; html = profile(p); nav = 'players'; title = p.ign; }
  else if (h.startsWith('m-') && G[h.slice(2)]) { const g = G[h.slice(2)]; html = match(g); nav = 'matches'; title = `${g.year} ${stageName(g)} on ${g.map}`; }
  else if (VIEWS[h]) { html = VIEWS[h](); title = TITLES[h]; }
  else { html = home(); nav = 'home'; title = 'Home'; }
  app.innerHTML = html;
  document.title = `${title} · Valo Peeps Tourney Stats`;
  document.querySelectorAll('[data-nav]').forEach(a => {
    const on = a.dataset.nav === nav;
    a.classList.toggle('on', on);
    if (on) { a.setAttribute('aria-current', 'page'); a.scrollIntoView?.({block: 'nearest', inline: 'nearest'}); } else a.removeAttribute('aria-current');
  });
  fillLB(); fillPlayers();
  after.forEach(fn => fn());
  if (!keepScroll && current !== h) window.scrollTo(0, 0);
  current = h;
  hideTip();
}

/* ---------------- events ---------------- */
addEventListener('hashchange', () => render(false));
document.addEventListener('click', e => {
  const t = e.target.closest('[data-year],[data-sort],[data-lbmode],[data-lbcols],[data-cmp]');
  if (!t) return;
  if (t.dataset.year) {
    const y = t.dataset.year === 'all' ? 'all' : +t.dataset.year;
    state.year = y; store.set('year', y);
    state.lb.min = y === 'all' ? 3 : 1;
    render(true);
  } else if (t.dataset.sort) {
    const k = t.dataset.sort;
    if (state.lb.sort === k) state.lb.dir *= -1; else { state.lb.sort = k; state.lb.dir = COLS.find(c => c.k === k).low ? 1 : -1; }
    const sel = document.getElementById('lb-sort'); if (sel) sel.value = k;
    fillLB();
  } else if (t.dataset.lbmode) { state.lb.mode = t.dataset.lbmode; render(true); }
  else if (t.dataset.lbcols) {
    state.lb.cols = t.dataset.lbcols;
    if (t.dataset.lbcols === 'simple' && !COLS.find(c => c.k === state.lb.sort).simple) { state.lb.sort = 'acs'; state.lb.dir = -1; }
    render(true);
  } else if (t.dataset.cmp) {
    const id = t.dataset.cmp, other = (state.cmp || []).find(x => x !== id);
    const fallback = playerStats('all').filter(s => s.n >= 5).sort(by(s => s.acs)).map(s => P[s.ign].id).find(x => x !== id);
    state.cmp = [id, other && PID[other] ? other : fallback];
    store.set('cmp', state.cmp);
  }
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'lb-q') { state.lb.q = e.target.value; fillLB(); }
  if (id === 'pl-q') { state.pl.q = e.target.value; fillPlayers(); }
});
document.addEventListener('change', e => {
  const {id, value} = e.target;
  if (id === 'lb-min') { state.lb.min = +value; fillLB(); }
  if (id === 'lb-sort') { state.lb.sort = value; state.lb.dir = COLS.find(c => c.k === value).low ? 1 : -1; if (!COLS.find(c => c.k === value).simple) state.lb.cols = 'all'; render(true); }
  if (id === 'pl-sort') { state.pl.sort = value; fillPlayers(); }
  if (id === 'ag-sort') { state.ag.sort = value; render(true); }
  if (id === 'cmp-a' || id === 'cmp-b') {
    state.cmp = [document.getElementById('cmp-a').value, document.getElementById('cmp-b').value];
    store.set('cmp', state.cmp); render(true);
  }
});

/* ---------------- tooltip ---------------- */
let tipEl = null;
function showTip(el, x, y) {
  tipEl = el;
  tip.innerHTML = el.dataset.tip;
  tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px';
  tip.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + 'px';
}
function hideTip() { tip.hidden = true; tipEl = null; }
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else if (tipEl && e.pointerType === 'mouse') hideTip();
});
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('[data-tip]');
  if (el) showTip(el, e.clientX, e.clientY); else hideTip();
});
document.addEventListener('focusin', e => {
  const el = e.target.closest?.('[data-tip]');
  if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } else if (tipEl) hideTip();
});
addEventListener('scroll', () => tipEl && hideTip(), {passive: true});

render(false);
})();
