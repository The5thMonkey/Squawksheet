import * as TR from './trophies.js?v=6545278328';
import * as SP from './spotlight.js?v=6545278328';
import * as C from './core.js?v=6545278328';
import * as GATE from './gate.js?v=6545278328';

const $app = document.getElementById('app');
let IX = null;
const TABLES = {};

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = id => IX.players[id];
const pname = id => P(id)?.name ?? id;
const plink = id => P(id) ? `<a href="#/player/${id}">${esc(pname(id))}</a>` : esc(id);
const tname = c => IX.teams[c] ?? c ?? '';
const tchip = (c, abbr = false) => { if (!c) return ''; const [bg, fg] = C.teamColor(IX.data, c); return `<span class="team" style="background:${bg};color:${fg}">${esc(abbr ? c : tname(c))}</span>`; };
const tlogoSrc = c => (IX.data.team_logos || {})[c];
const tlogo = (c, cls = 'tlogo') => tlogoSrc(c) ? `<img class="${cls}" src="${esc(tlogoSrc(c))}" alt="${esc(tname(c))} logo">` : `<span class="${cls} none" style="background:${C.teamColor(IX.data, c)[0]};color:${C.teamColor(IX.data, c)[1]}">${esc(c)}</span>`;
const slink = id => `<a href="#/season/${id}">${esc(IX.seasonById[id]?.name ?? id)}</a>`;
const glink = (g, label) => `<a href="#/game/${g.id}">${label}</a>`;
const resPill = g => g.status !== 'final' ? '<span class="pill T">—</span>' : `<span class="pill ${g.result}">${g.result}${g.ot && g.result !== 'OTL' ? ' ' + g.ot : g.result === 'OTL' && g.ot === 'SO' ? ' SO' : ''}</span>`;
const score = g => g.status === 'final' ? `${g.gf}–${g.ga}${g.forfeit ? ' <span class="pill T" title="Awarded by forfeit">FF</span>' : ''}` : 'scheduled';
const ppg = (p, gp) => gp ? p / gp : null;
const info = html => `<span class="info" tabindex="0" aria-label="More info">i<span class="tip">${html}</span></span>`;
// YouTube links play inside the site; anything else (e.g. Google Photos) opens in a new tab
const ytInfo = url => { try { const u = new URL(url); let id = null;
  if (u.hostname === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (/(^|\.)youtube\.com$/.test(u.hostname)) id = u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1];
  if (!id) return null; const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
  const m = String(t).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/); const start = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  return { id, start }; } catch { return null; } };
function openVideo(btn) {
  const li = btn.closest('[data-goal]'); const box = li?.querySelector('.vidbox'); if (!box) return;
  const open = !box.hidden;
  document.querySelectorAll('.vidbox').forEach(b => { b.hidden = true; b.innerHTML = ''; });
  document.querySelectorAll('.vidbtn.on').forEach(b => b.classList.remove('on'));
  if (open) return;
  const y = ytInfo(btn.dataset.url);
  box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(y.id)}?autoplay=1&rel=0&playsinline=1${y.start ? '&start=' + y.start : ''}" title="Goal video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><a class="small" href="${esc(btn.dataset.url)}" target="_blank" rel="noopener">Open on YouTube ↗</a>`;
  box.hidden = false; btn.classList.add('on');
}
document.addEventListener('click', e => { const b = e.target.closest('.vidbtn'); if (b) { e.preventDefault(); openVideo(b); } });
const vidIcon = url => url ? `<a class="vid" href="${esc(url)}" target="_blank" rel="noopener" title="Goal video">▶</a>` : '';
const seasonBadge = s => s.tracking === 'game-log'
  ? `<span class="pill ver" title="Game-by-game log">game log</span>`
  : '';

function table(id, cols, rows, sort, opts = {}) {
  TABLES[id] = { cols, rows, sort: TABLES[id]?.sort ?? sort, opts };
  return `<div class="tw" id="t-${id}">${renderTable(id)}</div>`;
}
function renderTable(id) {
  const { cols, rows, sort, opts } = TABLES[id];
  let rs = [...rows];
  if (sort) {
    const c = cols.find(c => c.k === sort.k);
    const v = c?.v || (r => r[sort.k]);
    rs.sort((a, b) => { const x = v(a), y = v(b); const nx = x == null || Number.isNaN(x), ny = y == null || Number.isNaN(y); if (nx && ny) return 0; if (nx) return 1; if (ny) return -1; return (x > y ? 1 : x < y ? -1 : 0) * (sort.asc ? 1 : -1); });
  }
  if (opts.limit) rs = rs.slice(0, opts.limit);
  const head = cols.map(c => `<th class="${c.l ? 'l ' : ''}${c.nosort ? '' : 'sort '}${sort?.k === c.k ? 'on' + (sort.asc ? ' asc' : '') : ''}" data-t="${id}" data-k="${c.k}" title="${esc(c.title || '')}">${c.h}</th>`).join('');
  const body = rs.map((r, i) => `<tr${r._cls ? ` class="${r._cls}"` : ''}>${cols.map(c => `<td class="${c.l ? 'l' : ''} ${c.cls || ''}">${c.f ? c.f(r, i) : (r[c.k] ?? '')}</td>`).join('')}</tr>`).join('');
  const foot = opts.total ? `<tr class="tot">${cols.map(c => `<td class="${c.l ? 'l' : ''}">${opts.total[c.k] ?? ''}</td>`).join('')}</tr>` : '';
  return `<table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td class="l muted" colspan="${cols.length}">Nothing here yet.</td></tr>`}${foot}</tbody></table>`;
}
document.addEventListener('click', e => {
  const th = e.target.closest('th.sort'); if (!th) return;
  const t = TABLES[th.dataset.t]; const k = th.dataset.k;
  t.sort = t.sort?.k === k ? { k, asc: !t.sort.asc } : { k, asc: false };
  document.getElementById('t-' + th.dataset.t).innerHTML = renderTable(th.dataset.t);
});

function seasonSummary(s) {
  const rec = C.teamRecord(IX, s);
  const all = { w: rec.reg.w + rec.po.w, l: rec.reg.l + rec.po.l, t: rec.reg.t + rec.po.t, otl: rec.reg.otl + rec.po.otl };
  const gf = rec.computed ? rec.reg.gf + rec.po.gf : rec.gfAll, ga = rec.computed ? rec.reg.ga + rec.po.ga : rec.gaAll;
  // points leader & cup leader computed from lines
  const lines = [];
  const pids = C.seasonPeople(IX, s);
  for (const pid of pids) { const l = C.skaterSeasonLine(IX, s, pid); if (l) lines.push({ pid, ...l }); const gl = C.goalieSeasonLine(IX, s, pid); if (gl?.cup) lines.push({ pid, pts: -1, cup: gl.cup }); }
  const top = (k) => { const m = Math.max(...lines.map(l => l[k] ?? 0)); return m > 0 ? { v: m, who: lines.filter(l => l[k] === m).map(l => l.pid) } : null; };
  return { s, rec, all, gf, ga, pl: top('pts'), cup: s.tracking === 'game-log' ? top('cup') : null };
}
const starNames = (slot, sep = ' & ') => C.starSlot(slot).map(p => esc(pname(p))).join(sep);   // a split star lists everyone in it
const whoList = t => t ? t.who.map(plink).join(' / ') + ` <span class="muted">(${t.v})</span>` : '<span class="muted">–</span>';

// ---------- the WinterSquawks banner (home, Seasons, Players, Opponents) ----------
// groups: [{ title, items: [{ k, v, s? }] }] shown under the name.
function wsqBanner(sub, groups = []) {
  const champs = IX.seasons.filter(s => s.champion), pres = IX.seasons.filter(s => s.presidents);
  const gs = groups.filter(g => g.items.length).map(g => `<div class="hb-group">${g.title ? `<div class="hb-title">${g.title}</div>` : ''}<div class="hb-items">${g.items.map(i =>
    `<div class="hb-item${i.cls ? ' ' + i.cls : ''}">${i.pre || ''}<div><div class="hb-k">${i.k}</div><div class="hb-v">${i.v}</div>${i.s ? `<div class="hb-s">${i.s}</div>` : ''}${i.post || ''}</div></div>`).join('')}</div></div>`).join('');
  return `<section class="hero"><div class="hero-id"><img class="hero-logo" src="img/logos/alternate.png" alt=""><div><h1>WinterSquawks</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>
  <div class="trophies stacked">${champs.length ? `<div title="Stanley Keg championships">${'🏆'.repeat(champs.length)}</div>` : ''}${pres.length ? `<div title="President's Trophies">${'🥇'.repeat(pres.length)}</div>` : ''}</div>
  ${gs ? `<div class="hb-groups">${gs}</div>` : ''}</section>`;
}
// SV% cell; games without shot data use the league's average shots per team per game, and are flagged
const svCell = r => { if (!r.sa) return '–'; const v = C.fmt.n3(1 - r.gaS / r.sa);
  return r.saEst ? `<span class="est" title="Includes ${r.saEst} game${r.saEst === 1 ? '' : 's'} without shot data, assumed at the league average of ${C.avgTeamShots(IX.data).toFixed(1)} shots against">${v}*</span>` : v; };
const avg = (xs) => { const v = xs.filter(x => x != null && !Number.isNaN(x)); return v.length ? { v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; };
const f1 = a => a ? a.v.toFixed(1) : '–';
const seasonsNote = (a, total) => a && a.n < total ? `${a.n} seasons` : '';

// ---------- pages ----------
function pageHome() {
  const S = IX.seasons;
  const sums = S.map(seasonSummary);
  const tot = sums.reduce((a, x) => ({ w: a.w + x.all.w, l: a.l + x.all.l, t: a.t + x.all.t, otl: a.otl + x.all.otl }), { w: 0, l: 0, t: 0, otl: 0 });
  const champs = S.filter(s => s.champion), pres = S.filter(s => s.presidents);
  const cur = C.homeSeason(IX); const cs = seasonSummary(cur);
  const cg = IX.gamesBySeason[cur.id] || [];
  const last = [...cg].reverse().find(C.final), next = cg.find(g => g.status !== 'final');
  // last 10 logged games, newest first, across seasons
  const recent = S.flatMap(s => IX.gamesBySeason[s.id] || []).filter(C.final).slice(-10).reverse();
  return `
  ${wsqBanner(`All-time ${tot.w}-${tot.l}-${tot.t}-${tot.otl} ${info('W-L-T-OTL, regular season and playoffs combined.')}`)}
  <div class="grid g4">
    <div class="stat"><div class="k">Stanley Kegs</div><div class="v">${champs.length}</div><div class="s">${champs.map(s => slink(s.id)).join(', ')}</div></div>
    <div class="stat"><div class="k">President's Trophies</div><div class="v">${pres.length}</div><div class="s">${pres.map(s => slink(s.id)).join(', ')}</div></div>
    <div class="stat"><div class="k">Seasons</div><div class="v">${S.indexOf(cur) + 1}</div><div class="s">${IX.seasons[0].name} – ${cur.name}</div></div>
    <div class="stat"><div class="k">Games played</div><div class="v">${sums.reduce((a, x) => a + x.rec.reg.gp + x.rec.po.gp, 0)}</div><div class="s">${IX.data.games.filter(C.final).length} with game logs</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h2 style="margin-top:0">${esc(cur.name)} ${seasonBadge(cur)}</h2>
      <div class="kv"><dt>Record</dt><dd>${C.fmt.rec4(cs.rec.reg)} (W-L-T-OTL) · ${C.points(IX.data, cs.rec.reg)} pts${C.place(cur, IX.data) ? ' · ' + ordinal(C.place(cur, IX.data)) + ' place' : ''}</dd>
      <dt>Last game</dt><dd>${last ? `${glink(last, `${C.fmt.date(last.date)} vs ${tchip(last.opponent)}`)} ${resPill(last)} ${score(last)}` : '–'}</dd>
      <dt><span class="hovertip" tabindex="0">Next game ⓘ<span class="tip wide">${milestoneHtml()}</span></span></dt><dd>${next ? `${C.fmt.date(next.date)} ${C.fmt.time(next.time)} vs ${tchip(next.opponent)}` : '–'}</dd>
      <dt>Points leader</dt><dd>${whoList(cs.pl)}</dd><dt>Squawk 🏆 leader</dt><dd>${whoList(cs.cup)}</dd></div>
      <h3 style="margin-top:1rem">Recent games ${info('The last 10 games with a game log, newest first. Can include games from earlier seasons.')}</h3>
      <div class="tw"><table><tbody>${recent.map(g => `<tr><td class="l">${glink(g, C.fmt.date(g.date))}</td><td class="l">${tchip(g.opponent)}</td><td>${resPill(g)}</td><td>${score(g)}</td><td class="l small">${C.starSlot(g.stars[0]).length ? '⭐ ' + (C.starSlot(g.stars[0]).length > 1 ? C.starSlot(g.stars[0]).map(p => esc(pname(p).split(' ').pop())).join(' & ') : starNames(g.stars[0])) : ''}</td></tr>`).join('')}</tbody></table></div>
      <p><a href="#/season/${cur.id}">Full season page →</a></p>
      <div class="home-st"><h3 style="margin-top:1rem">Division standings ${info(`${esc(cur.name)}. The record (W, L, T, OTL, PTS) is regular season only; GF, GA, DIFF, SH% and SO include the playoffs. 2 points for a win, 1 for a tie or an overtime/shootout loss.`)}</h3>
        ${standingsExt(cur, 'home-st')}</div></div>
    ${nextGameCard(next, cur)}
  </div>
  <h2>${esc(cur.name)} playoffs</h2>${bracketHtml(cur)}`;
}
// ---------- next game: the lineup on a half sheet of ice ----------
// Line 1, D pair 1 and the goalie in position (photos, numbers, names) with the players behind them in each spot listed
// underneath (names only); the home team's logo at centre ice; then the date/time/countdown, the opponent, head-to-head
// and milestones in reach for tonight's lineup.
const laOffset = d => { try { const s = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'shortOffset' }).formatToParts(d).find(x => x.type === 'timeZoneName')?.value || 'GMT-8';
  const m = s.match(/GMT([+-]\d+)(?::(\d+))?/); return m ? `${m[1].startsWith('-') ? '-' : '+'}${String(Math.abs(+m[1])).padStart(2, '0')}:${m[2] || '00'}` : '-08:00'; } catch { return '-08:00'; } };
const gameStart = g => g?.date ? new Date(`${g.date}T${g.time || '12:00'}:00${laOffset(new Date(`${g.date}T12:00:00Z`))}`) : null;
const laDate = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d);
function whenText(g, now = new Date()) {
  const t = gameStart(g); if (!t) return { day: 'Date to be set', rel: '' };
  const today = laDate(now), tomorrow = laDate(new Date(now.getTime() + 864e5)), mins = Math.round((t - now) / 6e4);
  const time = g.time ? C.fmt.time(g.time) : '';
  const day = g.date === today ? (g.time && g.time >= '17:00' ? 'Tonight' : 'Today') : g.date === tomorrow ? 'Tomorrow' : new Date(`${g.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const rel = mins > 0 ? `in ${mins >= 2880 ? Math.round(mins / 1440) + ' days' : mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + 'm'}` : mins > -80 ? 'underway' : 'waiting for the final score';
  return { day: `${day}${time ? ' · ' + time : ''}`, rel };
}

// LED countdown clock (seven-segment digits, like a gym timer): HH:MM:SS to puck drop, DD:HH:MM:SS when a day or more out.
// At puck drop it holds 00:00:00 with a caption.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function segDigit(n) {
  const W = 50, H = 90, t = 9, k = t / 2, on = SEG[n] || '';
  const h = (x1, x2, y) => `${x1},${y} ${x1 + k},${y - k} ${x2 - k},${y - k} ${x2},${y} ${x2 - k},${y + k} ${x1 + k},${y + k}`;
  const v = (x, y1, y2) => `${x},${y1} ${x + k},${y1 + k} ${x + k},${y2 - k} ${x},${y2} ${x - k},${y2 - k} ${x - k},${y1 + k}`;
  const P = { a: h(k + 1.5, W - k - 1.5, k), g: h(k + 1.5, W - k - 1.5, H / 2), d: h(k + 1.5, W - k - 1.5, H - k),
    f: v(k, k + 1.5, H / 2 - 1.5), b: v(W - k, k + 1.5, H / 2 - 1.5), e: v(k, H / 2 + 1.5, H - k - 1.5), c: v(W - k, H / 2 + 1.5, H - k - 1.5) };
  return `<svg class="led-d" viewBox="-2 -2 ${W + 4} ${H + 4}" aria-hidden="true">${'abcdefg'.split('').map(x => `<polygon class="${on.includes(x) ? 'on' : 'off'}" points="${P[x]}"/>`).join('')}</svg>`;
}
const ledColon = '<svg class="led-c" viewBox="0 0 14 94" aria-hidden="true"><circle class="on" cx="7" cy="30" r="5"/><circle class="on" cx="7" cy="64" r="5"/></svg>';
function ledClock(g, now = new Date()) {
  const t = gameStart(g); if (!t) return '';
  let sec = Math.max(0, Math.floor((t - now) / 1000));
  const d = Math.floor(sec / 86400); sec %= 86400;
  const groups = [...(d ? [[Math.min(d, 99), 'days']] : []), [Math.floor(sec / 3600), 'hrs'], [Math.floor(sec / 60) % 60, 'min'], [sec % 60, 'sec']];
  const mins = (t - now) / 6e4;
  const cap = mins > 0 ? '' : mins > -80 ? 'Underway' : 'Waiting for the final score';
  const label = mins > 0 ? `Puck drop in ${groups.map(([n, u]) => `${n} ${u}`).join(' ')}` : cap;
  return `<span class="led" role="img" aria-label="${label}">${groups.map(([n, u]) => `<span class="led-g">${String(n).padStart(2, '0').split('').map(segDigit).join('')}<span class="led-u">${u}</span></span>`).join(ledColon)}</span>${cap ? `<span class="led-cap">${cap}</span>` : ''}`;
}
setInterval(() => document.querySelectorAll('[data-clock]').forEach(el => { const g = IX?.data.games.find(x => x.id === el.dataset.clock); if (g) el.innerHTML = ledClock(g); }), 1000);

function nextGameCard(next, cur) {
  if (!next) return spotlightCard();
  const s = IX.seasonById[next.season], lu = next.lineup || { f: [], d: [], g: [] };
  const num = id => (s.roster || []).find(e => e.player === id)?.number ?? P(id)?.number ?? '';
  const short = id => { const n = pname(id).trim().split(/\s+/); return n.length > 1 ? `${n[0][0]}. ${n.slice(1).join(' ')}` : n[0]; };
  const photo = id => { const p = P(id); return esc(pickPhoto(p) || `img/players/${id}.jpg`); };
  const fallback = id => esc(defaultPhoto(P(id) || {}));
  const goalie = next.goalie || lu.g?.[0] || null;
  const f1 = lu.f?.[0] || [], d1 = lu.d?.[0] || [];
  const anyLines = [...(lu.f || []).flat(), ...(lu.d || []).flat()].some(Boolean);
  // positions on the half sheet (% of the ice box): centre ice at the top, the goal at the bottom; attacking up, so left is left.
  // Under each starter: the players in that spot on the other lines (names only), e.g. LW on lines 2 and 3.
  const col = (rows, i) => (rows || []).slice(1).map((r, k) => [k + 2, r?.[i]]).filter(([, p]) => p);
  const backupG = (lu.g || []).filter(p => p && p !== goalie).map(p => ['B', p]);
  const spots = [[goalie, 'G', 50, 81, backupG], [d1[0], 'LD', 30, 65, col(lu.d, 0)], [d1[1], 'RD', 70, 65, col(lu.d, 1)],
    [f1[0], 'LW', 18, 41, col(lu.f, 0)], [f1[1], 'C', 50, 41, col(lu.f, 1)], [f1[2], 'RW', 82, 41, col(lu.f, 2)]];
  const backups = list => list.length ? `<span class="ng-bk">${list.map(([n, p]) => `<a href="#/player/${p}"><b>${n === 'B' ? 'Backup' : n}</b> ${esc(short(p))}</a>`).join('')}</span>` : '';
  const token = ([id, pos, x, y, bk]) => `<div class="ng-p${id ? '' : ' tbd'}" style="left:${x}%;top:${y}%">${id
    ? `<a class="ng-me" href="#/player/${id}" title="${esc(pname(id))}"><span class="ng-ph"><img src="${photo(id)}" alt="" onerror="this.onerror=null;this.src='${fallback(id)}'"></span>${num(id) !== '' ? `<span class="ng-no">#${esc(num(id))}</span>` : ''}<span class="ng-nm">${esc(short(id))}</span></a>`
    : `<span class="ng-me"><span class="ng-ph">${pos}</span><span class="ng-nm">TBD</span></span>`}${backups(bk)}</div>`;
  const home = next.home_away === 'home' ? 'WSQ' : next.home_away === 'away' ? next.opponent : null;
  // playoff round, from the bracket
  let round = '';
  if (next.playoff) { const b = C.playoffBracket(IX.data, s); const m = b?.rounds.flat().find(m => [m.a, m.b].includes('WSQ') && [m.a, m.b].includes(next.opponent));
    round = m ? `${['Quarterfinal', 'Semifinal', 'Final'][m.round]} · ${m.a === 'WSQ' ? m.seedA : m.seedB} vs ${m.a === 'WSQ' ? m.seedB : m.seedA}` : next.championship ? 'Final' : 'Playoffs'; }
  const w = whenText(next);
  return `<div class="card ng">
    <div class="ng-head"><div class="ng-top"><a class="ng-opp" href="#/team/${esc(next.opponent)}">${tlogo(next.opponent, 'tlogo')}<span>${esc(tname(next.opponent))}</span></a>
      <div class="ng-clock" data-clock="${next.id}">${ledClock(next)}</div></div>
      <div class="ng-when">${round ? `<span class="ng-round">${esc(round)}</span>` : ''}<span class="ng-day">${esc(w.day)}</span></div></div>
    <div class="ng-ice">${iceSVG(home)}${spots.map(token).join('')}</div>
    ${anyLines ? '' : `<p class="ng-soon">Lines coming soon${goalie ? ` · ${plink(goalie)} in goal` : ''}</p>`}
    ${nextGameExtras(next, cur, [...new Set([goalie, ...(lu.f || []).flat(), ...(lu.d || []).flat(), ...(lu.g || [])].filter(Boolean))])}
  </div>`;
}
// the three boxes under the lines: the opponent, head-to-head, milestones within reach for tonight's lineup
function nextGameExtras(next, cur, lineup) {
  const o = next.opponent, st = C.seasonStandings(IX.data, cur), row = st.find(r => r.team === o), place = row ? st.indexOf(row) + 1 : null;
  const strk = C.teamStreaks(IX.data, IX.seasons, cur.id)[o];
  const rec = r => `${r.w}-${r.l}-${r.t}-${r.otl}`;
  // head-to-head: this season from the game log; all time = the old hand-kept table (through S26) + the game log after it
  const vs = IX.data.games.filter(g => C.final(g) && g.opponent === o).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const tally = gs => gs.reduce((a, g) => { a[{ W: 'w', L: 'l', T: 't', OTL: 'otl' }[g.result]]++; return a; }, { w: 0, l: 0, t: 0, otl: 0 });
  const season = tally(vs.filter(g => g.season === cur.id));
  const leg = (IX.data.legacy?.head_to_head || []).find(h => h.opponent === o);
  const all = tally(vs.filter(g => C.seasonSort({ id: g.season }, { id: 'S26' }) > 0));
  if (leg) { for (const k of ['w', 'l', 't', 'otl']) all[k] += leg.regular[k] || 0; for (const k of ['w', 'l', 'otl']) all[k] += leg.playoffs[k] || 0; }
  const last = vs.at(-1);
  const ms = C.milestones(IX).players.filter(m => lineup.includes(m.player));
  const one = (n, stat) => n === 1 && stat !== 'PIM' ? stat.replace(/ies$/, 'y').replace(/s$/, '') : stat;
  return `<div class="ng-extras">
    <div class="ng-box"><div class="ng-k">${esc(tname(o))}</div>
      ${row ? `<div><b>${rec(row)}</b> <span class="muted">W-L-T-OTL</span></div><div>${row.pts} pts · ${ordinal(place)} place</div>` : '<div class="muted">No record yet</div>'}
      ${strk ? `<div>Streak <span class="strk s${strk.type}">${strk.type}${strk.n}</span></div>` : ''}</div>
    <div class="ng-box"><div class="ng-k">Head-to-head</div>
      <div>This season <b>${rec(season)}</b></div><div>All time <b>${rec(all)}</b></div>
      ${last ? `<div>Last: ${glink(last, C.fmt.date(last.date))} ${resPill(last)} ${score(last)}</div>` : ''}</div>
    <div class="ng-box"><div class="ng-k">Milestones in reach</div>
      ${ms.length ? `<ul class="ms">${ms.slice(0, 4).map(m => `<li>${plink(m.player)}: ${m.need} ${one(m.need, m.stat)} from ${m.target} ${m.stat}</li>`).join('')}</ul>` : `<div class="muted">${lineup.length > 1 ? 'None close in this lineup' : 'Shown once the lines are in'}</div>`}</div>
  </div>`;
}
// ---------- player spotlight (home page, while there's no next game) ----------
// One player a day, changing at midnight Pacific, with a stat they lead or share the lead in (js/spotlight.js finds it).
let SPOT = null;   // boards are worked out once per page load
function spotlightCard() {
  if (!SPOT) { const pool = SP.pool(IX, C), on = new Set(pool); SPOT = { by: SP.candidates(SP.boards(IX, C), p => on.has(p)), pool }; }
  // players who lead nothing are skipped in the rotation
  const pool = SPOT.pool.filter(p => SPOT.by[p]?.length);
  const day = SP.laDay();
  if (!pool.length) return `<div class="card ng"><div class="ng-head"><div class="ng-top"><span class="ng-opp"><span>Player spotlight</span></span></div></div><div class="ng-ice">${iceSVG(null)}</div></div>`;
  // A random player and stat each day, the same for everyone that day (seeded by the date). Players are shuffled in rounds so
  // everyone gets a day before anyone repeats; the stat is picked at random from the player's eight best.
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffled = round => { const r = rng(round * 7919 + 17), a = [...pool]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const n = pool.length, round = Math.floor(day / n), at = ((day % n) + n) % n;
  const order = shuffled(round);
  if (n > 1 && order[0] === shuffled(round - 1)[n - 1]) [order[0], order[1]] = [order[1], order[0]];   // no repeat across rounds
  const pid = order[at];
  const list = SPOT.by[pid], c = list[Math.floor(rng(day * 31 + 7)() * Math.min(8, list.length))], b = c.b, m = b.m;
  const num = id => { for (const s of [...IX.seasons].reverse()) { const e = (s.roster || []).find(x => x.player === id); if (e?.number) return e.number; } return P(id)?.number ?? ''; };
  const photo = id => esc(pickPhoto(P(id)) || `img/players/${id}.jpg`), fallback = id => esc(defaultPhoto(P(id) || {}));
  const who = c.r.pair || [pid], sen = SP.sentence(b, who.map(pname));
  const tok = (id, x) => `<div class="ng-p sp-p" style="left:${x}%;top:37.5%"><a class="ng-me" href="#/player/${id}" title="${esc(pname(id))}"><span class="ng-ph"><img src="${photo(id)}" alt="" onerror="this.onerror=null;this.src='${fallback(id)}'"></span>${num(id) !== '' ? `<span class="ng-no">#${esc(num(id))}</span>` : ''}<span class="ng-nm">${esc(pname(id))}</span></a></div>`;
  const extra = c.r.note ? esc(c.r.note) : c.r.span ? `${C.fmt.date(c.r.span[0])} – ${C.fmt.date(c.r.span[1])}` : c.r.game ? `<a href="#/game/${c.r.game}">${esc(C.fmt.date(IX.data.games.find(g => g.id === c.r.game)?.date) || 'the game')}</a>` : c.r.season ? esc(c.r.season) : '';
  const date = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
  return `<div class="card ng sp" data-spot-day="${day}">
    <div class="ng-head"><div class="ng-top"><span class="ng-opp"><span>Player spotlight</span></span></div>
      <div class="ng-when"><span class="ng-day">${esc(date)}</span> <span class="muted small">No game on the schedule yet · a new player every day at midnight</span></div></div>
    <div class="ng-ice sp-ice"><div class="sp-flip">
      <div class="sp-face sp-front">${iceSVG(null)}
        ${who.map((id, i) => tok(id, who.length === 1 ? 50 : i ? 70 : 30)).join('')}
        <div class="sp-box">
          <div class="sp-lead">${esc(sen.lead)}</div><div class="sp-nick">${esc(sen.nick)}</div>
          <div class="sp-stat">${esc(m.name)}</div>
          <div class="sp-filter">${esc(b.filter.label)}${b.min ? ` · ${esc(b.min)}` : ''}${c.tied > 0 && !b.qualify ? ` · tied for the lead with ${c.tied} other${c.tied > 1 ? 's' : ''}` : ''}</div>
          <div class="sp-val"><b>${esc(m.fmt(c.r.v))}</b></div>
          ${extra ? `<div class="sp-extra">${extra}</div>` : ''}
        </div>
      </div>
      <div class="sp-face sp-back" aria-hidden="true">${spotlightBack(c, who)}</div>
    </div></div>
    <button type="button" class="sp-dig" aria-expanded="false">Click to Dig In</button>
  </div>`;
}
// The back of the flipped ice: the games or seasons behind the stat, for this player only.
function spotlightBack(c, who) {
  const b = c.b, m = b.m, t = c.r.det ? c.r.det() : null;
  const game = id => IX.data.games.find(g => g.id === id);
  const cell = v => {
    if (v == null) return '';
    if (typeof v !== 'object') return esc(String(v));
    if (v.g) { const g = game(v.g); return g ? glink(g, esc(C.fmt.date(g.date) || g.id)) : esc(v.g); }
    if (v.r) { const g = game(v.r); return g ? `${resPill(g)} ${glink(g, score(g))}` : ''; }
    if (v.t) return esc(tname(v.t));
    if (v.s) return slink(v.s);
    if (v.p) return esc(pname(v.p));
    if (v.ps) return v.ps.map(x => esc(pname(x))).join(', ');
    if (v.count) return esc(v.count);
    return '';
  };
  const num = h => !['Date', 'Opponent', 'Result', 'Season', 'Scored', 'Assisted', 'Pos'].includes(h);
  const sen = SP.sentence(b, who.map(pname));
  return `<div class="sp-bk-head"><div class="sp-lead">${esc(sen.lead)}</div><div class="sp-nick">${esc(sen.nick)}</div>
      <div class="sp-bk-who">${who.map(id => esc(pname(id))).join(' &amp; ')} · <b>${esc(m.fmt(c.r.v))}</b></div>
      <div class="sp-filter">${esc(b.filter.label)}${b.min ? ` · ${esc(b.min)}` : ''}${c.tied > 0 && !b.qualify ? ` · tied for the lead with ${c.tied} other${c.tied > 1 ? 's' : ''}` : ''}</div></div>
    ${t ? `<div class="sp-bk-tw"><table class="sp-bk"><thead><tr>${t.head.map(h => `<th class="${num(h) ? '' : 'l'}">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${t.rows.map(r => `<tr>${r.map((v, i) => `<td class="${num(t.head[i]) ? '' : 'l'}">${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody>
      ${t.foot ? `<tfoot><tr>${t.foot.map((v, i) => `<td class="${num(t.head[i]) ? '' : 'l'}">${cell(v)}</td>`).join('')}</tr>${t.foot[0]?.sub ? `<tr class="sp-bk-subrow"><td class="l" colspan="${t.head.length}">${esc(t.foot[0].sub)}</td></tr>` : ''}</tfoot>` : ''}</table></div>` : '<p class="muted">No breakdown for this one.</p>'}
    ${t?.notes?.length ? `<div class="sp-bk-notes">${t.notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}`;
}
// "Click to Dig In": flip the ice like a card to show the breakdown, and back again
document.addEventListener('click', e => {
  const btn = e.target.closest('.sp-dig'); if (!btn) return;
  const card = btn.closest('.sp'), on = card.classList.toggle('flipped');
  btn.textContent = on ? 'Flip back to the ice' : 'Click to Dig In'; btn.setAttribute('aria-expanded', String(on));
  card.querySelector('.sp-back')?.setAttribute('aria-hidden', String(!on)); card.querySelector('.sp-front')?.setAttribute('aria-hidden', String(on));
});
// at midnight Pacific, swap in the next player if the home page is open
setInterval(() => { const el = document.querySelector('[data-spot-day]'); if (el && +el.dataset.spotDay !== SP.laDay()) el.outerHTML = spotlightCard(); }, 60000);

// centre-ice logo when the Squawks are home: blue (#659cc3) and red (#a90707) are the main colours in primary.png / alternate.png
const CENTER_LOGO = [{ src: 'img/logos/primary.png', fill: '#659cc3', w: 240 }, { src: 'img/logos/alternate.png', fill: '#a90707', w: 240 },
  { src: 'img/logos/secondary.png', fill: '#fff', w: 200 }][Math.floor(Math.random() * 3)];
// a half sheet of ice, upright: centre ice (with the home team's logo) at the top, the end boards and the goal at the bottom
function iceSVG(home) {
  const W = 850, H = 1170, cx = W / 2;
  const circle = (x, y) => `<circle cx="${x}" cy="${y}" r="150" fill="none" stroke="#d6323a" stroke-width="5"/><circle cx="${x}" cy="${y}" r="10" fill="#d6323a"/>
    <path d="M${x - 150} ${y - 40} h-18 M${x - 150} ${y + 40} h-18 M${x + 150} ${y - 40} h18 M${x + 150} ${y + 40} h18" stroke="#d6323a" stroke-width="5"/>`;
  const rink = `M0 0 H${W} V${H - 280} A280 280 0 0 1 ${W - 280} ${H} H280 A280 280 0 0 1 0 ${H - 280} Z`;
  // Squawks at home: one of the three Squawks logos, picked at random each page load. The blue and red logos sit on a centre
  // circle tinted with their own main colour at 25%, so their see-through parts and the rest of the circle read as one tint.
  const sq = home === 'WSQ' || !home ? CENTER_LOGO : null;   // no home team known yet: a Squawks logo
  const logo = sq ? `<circle cx="${cx}" cy="170" r="147" fill="${sq.fill}" opacity="${sq.fill === '#fff' ? '.75' : '.25'}"/><image href="${sq.src}" x="${cx - sq.w / 2}" y="${170 - sq.w / 2}" width="${sq.w}" height="${sq.w}" preserveAspectRatio="xMidYMid meet"/>`
    : home && tlogoSrc(home) ? `<circle cx="${cx}" cy="170" r="132" fill="#fff" opacity=".75"/><image href="${esc(tlogoSrc(home))}" x="${cx - 120}" y="50" width="240" height="240" preserveAspectRatio="xMidYMid meet" clip-path="url(#ngLogo)"/>`
    : `<circle cx="${cx}" cy="170" r="132" fill="#fff" opacity=".8"/><text x="${cx}" y="184" text-anchor="middle" font-family="var(--head, sans-serif)" font-size="42" font-weight="700" fill="#1f5fbf" opacity=".7">DIV 4</text>`;
  return `<svg class="ng-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="ngIce" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7fbfe"/><stop offset="1" stop-color="#e3edf5"/></linearGradient>
      <pattern id="ngMesh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H7 M0 0 V7" stroke="#8d99a6" stroke-width="1.1" fill="none"/></pattern>
      <filter id="ngSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
      <clipPath id="ngLogo"><circle cx="${cx}" cy="170" r="132"/></clipPath><clipPath id="ngRink"><path d="${rink}"/></clipPath></defs>
    <g clip-path="url(#ngRink)">
      <rect width="${W}" height="${H}" fill="url(#ngIce)"/>
      <path d="M140 330 C180 500 120 700 170 900 M700 300 C650 520 730 720 680 960 M420 560 C380 660 460 800 400 880" stroke="#cfdde8" stroke-width="3" fill="none" opacity=".7"/>
      <rect x="0" y="164" width="${W}" height="12" fill="#d6323a"/>
      <circle cx="${cx}" cy="170" r="150" fill="none" stroke="#1f5fbf" stroke-width="5"/>
      ${logo}
      <rect x="0" y="414" width="${W}" height="14" fill="#1f5fbf"/>
      <circle cx="${cx - 220}" cy="370" r="10" fill="#d6323a"/><circle cx="${cx + 220}" cy="370" r="10" fill="#d6323a"/>
      ${circle(cx - 220, 860)}${circle(cx + 220, 860)}
      <rect x="0" y="1058" width="${W}" height="5" fill="#d6323a"/>
      ${goalCrease(cx, 1060.5)}
    </g>
    <path d="${rink}" fill="none" stroke="#16212b" stroke-width="10"/>
  </svg>`;
}
// The crease and the net seen from above, to scale (the ice is 10 units a foot). NHL measurements: the crease is a 6 ft
// radius arc closed by two lines 4 ft either side of centre, 4.5 ft long, with small marks 4 ft out; the goal mouth is 6 ft
// between the posts; the frame's base (white) runs 40 in deep and flares past the posts; the top frame (red) runs back
// about 22 in from the crossbar, with the netting stretched between them.
function goalCrease(cx, gy) {
  const k = 10 / 12, X = i => (cx + i * k).toFixed(1), Y = i => (gy + i * k).toFixed(1), pt = (x, y) => `${X(x)} ${Y(y)}`;
  const base = `M${pt(-37, 0)} L${pt(-44, 16)} Q${pt(-47, 24)} ${pt(-43, 32)} Q${pt(-38, 40)} ${pt(-28, 40)} L${pt(28, 40)} Q${pt(38, 40)} ${pt(43, 32)} Q${pt(47, 24)} ${pt(44, 16)} L${pt(37, 0)}`;
  const top = `M${pt(-37, 0)} Q${pt(-38, 18)} ${pt(-28, 21)} L${pt(28, 21)} Q${pt(38, 18)} ${pt(37, 0)}`;
  const crease = `M${pt(-48, 0)} V${Y(-54)} A72 72 0 0 1 ${X(48)} ${Y(-54)} V${Y(0)} Z`.replace(/A72 72/, `A${(72 * k).toFixed(1)} ${(72 * k).toFixed(1)}`);
  return `<path d="${crease}" fill="#9fcdf0" opacity=".85"/><path d="${crease}" fill="none" stroke="#d6323a" stroke-width="2.5"/>
      <path d="M${pt(-48, -48)} h${(5 * k).toFixed(1)} M${pt(48, -48)} h${(-5 * k).toFixed(1)}" stroke="#d6323a" stroke-width="2.5"/>
      <path d="${base} Z" fill="#1d2a36" opacity=".28" transform="translate(3 6)" filter="url(#ngSoft)"/>
      <path d="${base} Z" fill="#f4f7fa" opacity=".9"/><path d="${base} Z" fill="url(#ngMesh)" opacity=".75"/>
      <path d="${top} Z" fill="#fff" opacity=".55"/><path d="${top} Z" fill="url(#ngMesh)" opacity=".55"/>
      <path d="${base}" fill="none" stroke="#fff" stroke-width="4.5"/><path d="${base}" fill="none" stroke="#9aa6b2" stroke-width="1.2"/>
      <path d="${top}" fill="none" stroke="#c8102e" stroke-width="3"/>
      <path d="M${pt(-37, 0)} L${pt(37, 0)}" stroke="#c8102e" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="${X(-37)}" cy="${Y(0)}" r="2.6" fill="#a50d26"/><circle cx="${X(37)}" cy="${Y(0)}" r="2.6" fill="#a50d26"/>`;
}
function milestoneHtml() {
  const ms = C.milestones(IX);
  const one = (n, stat) => n === 1 && stat !== 'PIM' ? stat.replace(/ies$/, 'y').replace(/s$/, '') : stat;
  const sl = m => m.split === 'total' ? '' : ` ${m.splitLabel}`;
  const li = (m, who) => `<li class="${m.major ? 'major' : ''}">${who}: ${m.need} ${one(m.need, m.stat)} from ${m.target}${sl(m)} ${m.stat} <span class="muted">(${m.value})</span></li>`;
  const team = ms.team.length ? `<ul class="ms">${ms.team.map(m => li(m, 'Team')).join('')}</ul>` : '<p class="muted">None close right now.</p>';
  const pl = ms.players.length ? `<ul class="ms">${ms.players.map(m => li(m, esc(pname(m.player)))).join('')}</ul>` : '<p class="muted">None close right now.</p>';
  return `<b>Milestones watch</b><br><b>Team</b>${team}<b>Players</b>${pl}`;
}
function shootoutBlock(g) {
  if (g.forfeit) return `<p class="small"><span class="pill T">Forfeit</span> ${tchip(g.opponent)} forfeited; awarded ${g.gf}–${g.ga}. No scorer is credited.</p>`;
  if (g.ot !== 'SO') return '';
  const so = g.shootout;
  if (!so) return `<h3 style="margin-top:1rem">Shootout ${info('Shootout stats are kept separately and never count toward regular totals.')}</h3><p class="muted">No shootout stats recorded.</p>`;
  return `<h3 style="margin-top:1rem">Shootout ${info('Shootout stats are kept separately and never count toward regular totals.')}</h3>
    <p>Goals: ${(so.goals || []).length ? so.goals.map(plink).join(', ') : '<span class="muted">none</span>'}${so.goalie ? `<br>🥅 ${plink(so.goalie)}: ${so.saves ?? 0} saves, ${so.ga ?? 0} goals allowed` : ''}</p>`;
}
function shootoutTables(filt) {
  const so = C.shootoutTotals(IX);
  const nm = { k: 'name', h: 'Player', l: 1, f: c => plink(c.player), v: c => pname(c.player) };
  return `<p class="small">${info('Shootout stats started being tracked after the old sheets. They are kept on their own and never added to goals, points, wins or team totals.')}</p>
  <h2>Shooters</h2>${table('so-sk', [nm, { k: 'games', h: 'SO games' }, { k: 'att', h: 'Attempts' }, { k: 'g', h: 'Goals' }, { k: 'miss', h: 'Misses' }, { k: 'pct', h: 'SO%', f: c => c.att ? C.fmt.n3(c.g / c.att) : '–', v: c => c.att ? c.g / c.att : null, title: 'Shootout goals ÷ attempts' }], filt(so.skaters), { k: 'g', asc: false })}
  <h2>Goalies</h2>${table('so-gk', [nm, { k: 'gp', h: 'SO games' }, { k: 'w', h: 'SO wins' }, { k: 'saves', h: 'Saves' }, { k: 'ga', h: 'Goals allowed' },
    { k: 'sv', h: 'SV%', f: c => (c.saves + c.ga) ? C.fmt.n3(c.saves / (c.saves + c.ga)) : '–', v: c => (c.saves + c.ga) ? c.saves / (c.saves + c.ga) : null }], filt(so.goalies), { k: 'gp', asc: false })}`;
}
// ---------- division standings with extended stats (home page) ----------
function standingsExt(s, id) {
  const st = C.seasonStandings(IX.data, s), strk = C.teamStreaks(IX.data, IX.seasons, s.id);
  const sk = t => strk[t] ? `${strk[t].type}${strk[t].n}${strk[t].open ? '+' : ''}` : '–';
  const pct = r => r.sf ? r.gfS / r.sf : null;
  const cols = [
    { k: 'rk', h: '#', f: r => st.indexOf(r) + 1, v: r => st.indexOf(r) },
    { k: 'team', h: 'Team', l: 1, f: r => r.team === 'WSQ' ? tchip(r.team) : `<a class="tl" href="#/team/${esc(r.team)}">${tchip(r.team)}</a>`, v: r => tname(r.team) },
    { k: 'w', h: 'W' }, { k: 'l', h: 'L' }, { k: 't', h: 'T' }, { k: 'otl', h: 'OTL', title: 'Overtime and shootout losses' }, { k: 'pts', h: 'PTS' },
    { k: 'strk', h: 'STRK', title: 'Streak: wins (W) or losses (L) in a row, newest first, carried over from earlier seasons and including playoffs. An OT or shootout loss counts as a loss; a tie ends a streak (T). + means at least: older games have no dates, so the run may go back further.',
      f: r => `<span class="strk ${strk[r.team] ? 's' + strk[r.team].type : ''}">${sk(r.team)}</span>`, v: r => strk[r.team] ? (strk[r.team].type === 'W' ? 1 : strk[r.team].type === 'L' ? -1 : 0) * strk[r.team].n : null },
    { k: 'gf', h: 'GF' }, { k: 'ga', h: 'GA' }, { k: 'diff', h: 'DIFF', f: r => (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga), v: r => r.gf - r.ga },
    { k: 'shp', h: 'SH%', title: 'Shooting percentage: goals ÷ shots on goal, in games with shot data', f: r => pct(r) == null ? '–' : (pct(r) * 100).toFixed(1), v: pct },
    { k: 'shutouts', h: 'SO', title: 'Shutouts: games where the opponent scored 0' },
  ];
  return table(id, cols, st, null);
}

// ---------- playoff bracket ----------
function bracketHtml(s) {
  const b = C.playoffBracket(IX.data, s);
  if (!b) return '<p class="muted small">No bracket: the standings for this season don\'t rank eight teams.</p>';
  const names = ['Quarterfinals', 'Semifinals', 'Final'];
  const side = (m, t, seed, sc, linked) => {
    if (!t) return `<div class="bk-t tbd"><span class="bk-seed"></span><span class="bk-name">TBD</span><span class="bk-sc"></span></div>`;
    const cls = m.winner ? (m.winner === t ? ' win' : ' out') : '';
    return `<div class="bk-t${cls}"><span class="bk-seed">${seed ?? ''}</span><span class="bk-name">${t === 'WSQ' || linked ? tchip(t) : `<a class="tl" href="#/team/${esc(t)}">${tchip(t)}</a>`}</span><span class="bk-sc">${sc ?? ''}</span></div>`;
  };
  const tag = m => m.x?.ot ? `<span class="bk-ot">${m.x.ot}</span>` : '';
  const matchHtml = m => {
    const lk = !!m.x?.game;   // the whole match links to the game page, so team names aren't links (no nested links)
    const inner = `${side(m, m.a, m.seedA, m.x ? m.af : null, lk)}${side(m, m.b, m.seedB, m.x ? m.bf : null, lk)}${tag(m)}`;
    return `<div class="bk-m${m.x ? ' done' : ''}">${m.x?.game ? `<a class="bk-link" href="#/game/${m.x.game.id}" title="Game page">${inner}</a>` : inner}</div>`;
  };
  const champ = b.champion ? `<div class="bk-champ"><div class="bk-trophy">🏆</div>${tchip(b.champion)}<div class="small muted">Stanley Keg</div></div>` : `<div class="bk-champ empty"><div class="bk-trophy">🏆</div><div class="small muted">Stanley Keg</div></div>`;
  const other = b.other.length ? `<p class="small muted bk-other">Also played: ${b.other.map(x => `${x.game ? glink(x.game, `${esc(tname(x.a))} ${x.af}–${x.bf} ${esc(tname(x.b))}`) : `${esc(tname(x.a))} ${x.af}–${x.bf} ${esc(tname(x.b))}`}${x.championship ? ' (marked as the final)' : ''}`).join(' · ')}</p>` : '';
  return `${b.projected ? `<p class="small muted bk-note">If the playoffs started today: seeds from the current standings. Results fill in as playoff games are entered.</p>` : ''}
  <div class="bracket">${b.rounds.map((r, i) => `<div class="bk-col r${i}"><div class="bk-h">${names[i]}</div><div class="bk-ms">${r.map(matchHtml).join('')}</div></div>`).join('')}
    <div class="bk-col r3"><div class="bk-h">Champion</div><div class="bk-ms">${champ}</div></div></div>${other}`;
}

const ordinal = n => n +(['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

function seasonsTable(id) {
  const rows = [...IX.seasons].reverse().map(seasonSummary);
  return table(id, [
    { k: 'season', h: 'Season', l: 1, f: x => slink(x.s.id), v: x => x.s.year * 10 + C.TERM_ORDER[x.s.id[0]] },
    { k: 'place', h: 'Place', f: x => C.place(x.s, IX.data) ?? '', v: x => C.place(x.s, IX.data) },
    { k: 'gp', h: 'GP', f: x => x.rec.reg.gp + x.rec.po.gp, v: x => x.rec.reg.gp + x.rec.po.gp, title: 'Regular season + playoffs' },
    { k: 'rec', h: 'Reg. W-L-T-OTL', f: x => C.fmt.rec4(x.rec.reg), nosort: 1 },
    { k: 'pts', h: 'Pts', f: x => C.points(IX.data, x.rec.reg), v: x => C.points(IX.data, x.rec.reg), title: '2 per win, 1 per tie/OTL' },
    { k: 'po', h: 'Playoffs', f: x => x.rec.po.gp ? `${x.rec.po.w}-${x.rec.po.l}${x.rec.po.otl ? '-' + x.rec.po.otl : ''}` : '–', nosort: 1 },
    { k: 'gf', h: 'GF', f: x => x.gf ?? '–', v: x => x.gf }, { k: 'ga', h: 'GA', f: x => x.ga ?? '–', v: x => x.ga },
    { k: 'dif', h: 'Diff', f: x => x.gf != null && x.ga != null ? (x.gf - x.ga > 0 ? '+' : '') + (x.gf - x.ga) : '–', v: x => x.gf - x.ga },
    { k: 'pl', h: 'Points leader', l: 1, f: x => whoList(x.pl), nosort: 1 },
    { k: 'cup', h: 'Squawk 🏆', l: 1, f: x => x.cup ? whoList(x.cup) : '<span class="muted">–</span>', nosort: 1 },
    { k: 'res', h: 'Result', l: 1, cls: 'wrap', f: x => `${x.s.champion ? '<span class="pill champ">🏆 Champions</span> ' : ''}${x.s.presidents ? '<span class="pill champ">🥇</span> ' : ''}${esc(x.s.champion ? '' : x.s.result || '')}`, nosort: 1 },
  ], rows, null);
}
// The Squawks' average season: their regular-season standings line, averaged over finished seasons.
function seasonsBanner() {
  const cur = C.latestSeason(IX), done = IX.seasons.filter(s => !(s === cur && (IX.gamesBySeason[s.id] || []).some(g => !C.final(g))));
  const rows = done.map(s => { const x = seasonSummary(s), r = x.rec.reg;
    const gs = (IX.gamesBySeason[s.id] || []).filter(C.final), shot = gs.filter(g => g.shots_for != null && g.shots_against != null);
    return { place: C.place(s, IX.data), gp: r.gp, w: r.w, l: r.l, t: r.t, otl: r.otl, pts: C.points(IX.data, r), gf: x.gf, ga: x.ga,
      dif: x.gf != null && x.ga != null ? x.gf - x.ga : null,
      sf: s.tracking === 'game-log' && shot.length ? shot.reduce((n, g) => n + g.shots_for, 0) : null, sa: s.tracking === 'game-log' && shot.length ? shot.reduce((n, g) => n + g.shots_against, 0) : null,
      gfS: shot.reduce((n, g) => n + (g.gf || 0), 0), so: s.tracking === 'game-log' ? gs.filter(g => g.ga === 0).length : null }; });
  const N = rows.length, A = k => avg(rows.map(r => r[k])), sh = avg(rows.map(r => r.sf ? r.gfS / r.sf * 100 : null));
  const it = (k, a, fmt = f1) => ({ k, v: fmt(a), s: seasonsNote(a, N) });
  const sign = a => a ? (a.v > 0 ? '+' : '') + a.v.toFixed(1) : '–';
  return wsqBanner(`Average season · ${N} finished seasons ${info('Regular season, per season, over every finished season (the current one is left out until it ends). GF, GA and Diff are the Seasons table\'s numbers, which include playoffs. Shots, SH% and shutouts are tracked from Fall 2024. Points: 2 per win, 1 per tie or OT/SO loss.')}`, [{ items: [
    it('Finish', A('place'), a => a ? ordinal(Math.round(a.v)) + ` <span class="hb-s">(${a.v.toFixed(1)})</span>` : '–'),
    { k: 'Record', v: `${f1(A('w'))}-${f1(A('l'))}-${f1(A('t'))}-${f1(A('otl'))}`, s: 'W-L-T-OTL' }, it('GP', A('gp')), it('PTS', A('pts')),
    it('GF', A('gf')), it('GA', A('ga')), it('Diff', A('dif'), sign), it('SF', A('sf')), it('SA', A('sa')),
    { k: 'SH%', v: sh ? sh.v.toFixed(1) : '–', s: seasonsNote(sh, N) }, it('SO', A('so')),
  ] }]);
}
function pageSeasons() {
  return `${seasonsBanner()}<h1>Seasons ${info('Goals for/against before Fall 2024 are the old Overview totals and include playoffs. Points: 2 per win, 1 per tie or OT/SO loss.')}</h1>${seasonsTable('seasons')}`;
}

// Stanley Keg winner (left) and President's Trophy winner (right), in the Keg winner's colors
function winnersBand(s) {
  const a = (IX.data.awards || []).find(x => x.season === s.id);
  if (!a || !(a.stanley_keg || a.presidents)) return '';
  const [bg, fg] = C.teamColor(IX.data, a.stanley_keg || a.presidents);
  const sst = C.seasonStandings(IX.data, s);
  const rec = c => { const r = sst.find(x => x.team === c); if (!r) return '';
    const pos = sst.indexOf(r) + 1;
    return `${r.w != null ? `${r.w}-${r.l}-${r.t_otl ?? 0} · ` : ''}${r.pts} pts · ${ordinal(pos)} in standings`; };
  const logo = c => c === 'WSQ' ? '<img class="tlogo lg wsq" src="img/logos/secondary.png" alt="WinterSquawks logo">' : tlogo(c, 'tlogo lg');
  const side = (c, trophy, label, extra, right) => c ? `<div class="wb-side${right ? ' r' : ''}">${logo(c)}<div>
    <div class="wb-label">${trophy} ${label}</div><div class="wb-team">${esc(tname(c))}</div><div class="wb-info">${rec(c)}${extra ? `<br>${extra}` : ''}</div></div></div>` : '<div></div>';
  const final = a.runner_up ? `Beat ${esc(tname(a.runner_up))} in the final` : '';
  return `<section class="winners" style="--wb-bg:${bg};--wb-fg:${fg}">
    ${side(a.stanley_keg, '🏆', 'Stanley Keg', final, false)}
    ${side(a.presidents, '🥇', "President's Trophy", 'Regular-season champions', true)}</section>`;
}
function pageSeason(id) {
  const s = IX.seasonById[id]; if (!s) return notFound();
  const x = seasonSummary(s); const gs = IX.gamesBySeason[id] || [];
  const i = IX.seasons.indexOf(s), prev = IX.seasons[i - 1], next = IX.seasons[i + 1];
  const pids = C.seasonPeople(IX, s);
  const sk = [], gk = [];
  for (const pid of pids) { const l = C.skaterSeasonLine(IX, s, pid); if (l && (l.gp || l.g || l.a || l.cup)) sk.push({ pid, ...l }); const gl = C.goalieSeasonLine(IX, s, pid); if (gl) gk.push({ pid, ...gl }); }
  const tracked = s.tracking === 'game-log';
  const ver = C.verification(IX, s);
  const skCols = [
    { k: 'name', h: 'Skater', l: 1, f: r => `${plink(r.pid)}${r.tags?.length ? ` <span class="muted small">(${esc(r.tags.join(', '))})</span>` : ''}`, v: r => pname(r.pid) },
    { k: 'number', h: '#', f: r => r.number ?? '', v: r => +r.number }, { k: 'pos', h: 'Pos', f: r => r.pos ?? '' },
    { k: 'gp', h: 'GP' }, { k: 'g', h: 'G' }, { k: 'a', h: 'A' }, { k: 'pts', h: 'PTS' },
    { k: 'ppg', h: 'P/GP', f: r => C.fmt.n2(ppg(r.pts, r.gp)), v: r => ppg(r.pts, r.gp) },
    ...(tracked ? [{ k: 'cup', h: 'Squawk 🏆', title: 'Squawk Cup points' }, { k: 'pim', h: 'PIM' }, { k: 'vg', h: '▶ G', title: 'Goals with a video link' }] : []),
  ];
  const tot = { name: 'Team', gp: '', g: sk.reduce((a, r) => a + r.g, 0), a: sk.reduce((a, r) => a + r.a, 0) }; tot.pts = tot.g + tot.a;
  const gkCols = [
    { k: 'name', h: 'Goalie', l: 1, f: r => `${plink(r.pid)}${r.tags?.length ? ` <span class="muted small">(${esc(r.tags.join(', '))})</span>` : ''}`, v: r => pname(r.pid) },
    { k: 'gp', h: 'GP' }, { k: 'w', h: 'W' }, ...(tracked ? [{ k: 'l', h: 'L' }, { k: 't', h: 'T' }, { k: 'otl', h: 'OTL' }] : []),
    { k: 'ga', h: 'GA' }, { k: 'gaa', h: 'GAA', f: r => C.fmt.n2(r.gp ? r.ga / r.gp : null), v: r => r.gp ? r.ga / r.gp : null },
    ...(tracked ? [{ k: 'so', h: 'SO' }, { k: 'sv', h: 'SV%', f: svCell, v: r => r.sa ? 1 - r.gaS / r.sa : null, title: 'Games without shot data assume the league average shots per team per game (marked *)' }, { k: 'cup', h: 'Squawk 🏆' }] : []),
  ];
  const gameCols = [
    { k: 'date', h: 'Date', l: 1, f: g => glink(g, C.fmt.date(g.date) || '–') }, { k: 'time', h: 'Time', f: g => C.fmt.time(g.time), v: g => g.time || '' },
    { k: 'opp', h: 'Opponent', l: 1, f: g => tchip(g.opponent) + (g.playoff ? ` <span class="pill champ">${g.championship ? 'Final' : 'Playoff'}</span>` : '') },
    { k: 'res', h: 'Result', f: g => resPill(g) }, { k: 'score', h: 'Score', f: g => glink(g, score(g)) },
    { k: 'sh', h: 'Shots', f: g => g.shots_for != null ? `${g.shots_for}–${g.shots_against}` : '' },
    { k: 'gs', h: 'Goals', l: 1, f: g => g.goals.map(x => `${esc(initials(x.scorer, g.season))}${x.video ? '<span class="vid">▶</span>' : ''}`).join(' ') },
    { k: 'st', h: '⭐ Squawk Cup', l: 1, f: g => g.stars.map(s => C.starSlot(s).map(p => esc(pname(p).split(' ').pop())).join(' & ')).filter(Boolean).join(', ') },
  ];
  const st = C.seasonStandings(IX.data, s), live = !!s.standings_from_games;
  // Seasons with a sheet snapshot: the sheet's GP, GF and GA already count the playoffs (checked against the game log for the
  // Squawks, F24–S26), and its W/L/T-OTL/PTS are regular season. So GP is shown as regular-season games (sheet GP minus the
  // team's playoff games in league_games) and the averages divide by the sheet GP. Shots come from the games (league_games +
  // the game log, regular season and playoffs) where they were entered (W25 on). Order and record stay the sheet's.
  const comp = live ? null : C.computeStandings(IX.data, s.id);
  const poN = {}; if (!live) for (const g of IX.data.league_games || []) if (g.season === s.id && g.playoff && C.lgFinal(g)) { poN[g.home] = (poN[g.home] || 0) + 1; poN[g.away] = (poN[g.away] || 0) + 1; }
  // GF/GA from the games (owner) when every team's regular-season games that the sheet counts are entered (W25 on)
  const allIn = !live && st.length > 0 && st.every(r => { const c = comp.find(x => x.team === r.team); return r.gp != null && c?.gp > 0 && c.gp === r.gp - (poN[r.team] || 0); });
  const rows = live ? st : st.map(r => { const c = comp.find(x => x.team === r.team) || {};
    const gm = allIn ? { gf: c.gf, ga: c.ga, gpAll: c.gpAll, fromGames: true } : {};
    return { ...r, gp: r.gp != null ? r.gp - (poN[r.team] || 0) : null, gpAll: r.gp ?? null, ...gm, ...(c.shots ? { sf: c.sf, sa: c.sa, shots: c.shots } : { shots: 0 }) }; });
  const goalsFromGames = rows.some(r => r.fromGames);
  const has = k => rows.some(r => r[k] != null), shotsIn = rows.some(r => r.shots), goalsIn = has('gf') && has('ga');
  const stCols = [
    ...(live || st.length ? [{ k: 'rk', h: '#', f: r => rows.indexOf(r) + 1, v: r => rows.indexOf(r) }] : []),
    { k: 'team', h: 'Team', l: 1, f: r => r.team === 'WSQ' ? tchip(r.team) : `<a class="tl" href="#/team/${esc(r.team)}">${tchip(r.team)}</a>`, v: r => tname(r.team) },
    ...(has('gp') ? [{ k: 'gp', h: 'GP', title: 'Games played, regular season' }] : []),
    ...(has('w') ? [{ k: 'w', h: 'W' }, { k: 'l', h: 'L' }] : []),
    ...(live ? [{ k: 't', h: 'T' }, { k: 'otl', h: 'OTL', title: 'Overtime and shootout losses' }] : has('t_otl') ? [{ k: 't_otl', h: 'T/OTL', title: 'Ties and overtime/shootout losses' }] : []),
    { k: 'pts', h: 'PTS', f: r => r.pts ?? '' },
    ...(goalsIn ? [{ k: 'gf', h: 'GF', title: 'Goals for, regular season and playoffs' }, { k: 'ga', h: 'GA', title: 'Goals against, regular season and playoffs' },
      { k: 'diff', h: 'DIFF', f: r => r.gf == null ? '' : (r.gf - r.ga > 0 ? '+' : '') + (r.gf - r.ga), v: r => r.gf == null ? null : r.gf - r.ga }] : []),
    ...(shotsIn ? [{ k: 'sf', h: 'SF', title: 'Shots for, regular season and playoffs (games with shot data)', f: r => r.shots ? r.sf : '–' }, { k: 'sa', h: 'SA', title: 'Shots against, regular season and playoffs (games with shot data)', f: r => r.shots ? r.sa : '–' },
      { k: 'sdiff', h: 'SDIFF', title: 'Shot differential: SF − SA', f: r => r.shots ? (r.sf - r.sa > 0 ? '+' : '') + (r.sf - r.sa) : '–', v: r => r.shots ? r.sf - r.sa : null }] : []),
    ...(goalsIn && has('gpAll') ? [
      { k: 'gpg', h: 'GPG', title: 'Goals per game: GF ÷ every game played, regular season and playoffs', f: r => C.fmt.n2(r.gpAll ? r.gf / r.gpAll : null), v: r => r.gpAll ? r.gf / r.gpAll : null },
      { k: 'gaa', h: 'GAA', title: 'Goals against average: GA ÷ every game played, regular season and playoffs', f: r => C.fmt.n2(r.gpAll ? r.ga / r.gpAll : null), v: r => r.gpAll ? r.ga / r.gpAll : null }] : []),
    ...(shotsIn ? [
      { k: 'spg', h: 'SPG', title: 'Shots per game: SF ÷ games with shot data, regular season and playoffs', f: r => C.fmt.n2(r.shots ? r.sf / r.shots : null), v: r => r.shots ? r.sf / r.shots : null },
      { k: 'saa', h: 'SAA', title: 'Shots against average: SA ÷ games with shot data, regular season and playoffs', f: r => C.fmt.n2(r.shots ? r.sa / r.shots : null), v: r => r.shots ? r.sa / r.shots : null }] : []),
  ];
  const stNote = live ? 'Worked out from every game in the division: the Squawks\' games from the game log, the rest from the league games entered on the stats page. The record (GP, W, L, T, OTL, PTS) is regular season only; goal and shot totals and averages include the playoffs. 2 points for a win, 1 for a tie or an overtime/shootout loss.'
    : `Record, points, order${goalsIn && !goalsFromGames ? ', GF and GA' : ''} from the sheet copied at the end of the season.${goalsFromGames ? ' GF and GA are added up from the games entered.' : ''}${goalsIn ? ' The record is regular season only; GF, GA and the averages include the playoffs.' : ''}${shotsIn ? ' Shots are added up from the games entered (regular season and playoffs).' : ''}${goalsIn || shotsIn ? '' : ' Goals and shots weren\'t kept for this season.'}`;
  return `
  <p class="small">${prev ? `<a href="#/season/${prev.id}">← ${esc(prev.name)}</a>` : ''} ${next ? ` · <a href="#/season/${next.id}">${esc(next.name)} →</a>` : ''}</p>
  <section class="hero"><div class="hero-id"><img class="hero-logo" src="img/logos/alternate.png" alt=""><div><h1>${esc(s.name)}</h1><div class="sub">${esc(s.team_name)} · ${esc(s.division)} ${seasonBadge(s)} ${tracked ? info(`${ver.video_linked} of ${ver.goals} goals have a video link (▶). The links are kept for reference; the video tracking site is no longer online.`) : info("Season totals scraped by hand from the old league site, which no longer exists. They can't be checked game by game.")}</div>
  ${s.story_title ? `<div class="sub" style="margin-top:.4rem"><i>${esc(s.story_title)}</i></div>` : ''}</div></div>
  <div style="text-align:right"><div class="big">${C.fmt.rec4(x.rec.reg)}</div><div class="sub">W-L-T-OTL · ${C.points(IX.data, x.rec.reg)} pts${C.place(s, IX.data) ? ' · ' + ordinal(C.place(s, IX.data)) : ''}</div>
  <div class="sub">${s.champion ? '🏆 STANLEY KEG CHAMPIONS' : esc(s.result || '')}${s.presidents ? ' · 🥇 President\'s Trophy' : ''}</div></div></section>
  ${winnersBand(s)}
  ${st.length ? `<div class="st-po"><div><h2>Division standings ${info(stNote)}</h2>${table('st-' + id, stCols, rows, null)}</div>
  <div><h2>Playoffs</h2>${bracketHtml(s)}</div></div>` : ''}
  <h2>Skaters</h2>${table('sk-' + id, skCols, sk, { k: 'pts', asc: false }, { total: tot })}
  <h2>Goalies</h2>${table('gk-' + id, gkCols, gk, { k: 'gp', asc: false })}
  ${leadersBlock(s)}
  ${gs.length ? `<h2>Games</h2>${table('gm-' + id, gameCols, gs, null)}` : ''}
  ${storyBlock(s)}`;
}
function initials(pid, sid) { const p = P(pid); if (!p) return pid; return p.initials?.[sid] || p.name.split(' ').map(w => w[0]).join(''); }
function leadersBlock(s) {
  const L = s.leaders || {}; if (!L.art_ross?.length && !L.rocket?.length) return '';
  const li = arr => arr.filter(x => x.name).map(x => `<tr><td class="l">${esc(x.name)}</td><td class="l">${tchip(x.team)}</td><td>${x.value ?? ''}</td></tr>`).join('');
  return `<h2>League leaders</h2><div class="grid g2"><div class="tw"><table><thead><tr><th class="l">Art Ross (points)</th><th class="l">Team</th><th>PTS</th></tr></thead><tbody>${li(L.art_ross || [])}</tbody></table></div>
  <div class="tw"><table><thead><tr><th class="l">"Rocket" Richard (goals)</th><th class="l">Team</th><th>G</th></tr></thead><tbody>${li(L.rocket || [])}</tbody></table></div></div>`;
}
function storyBlock(s) {
  if (!s.story?.length) return '';
  // group by row so multi-column media grids read naturally
  const rows = {}; for (const l of s.story) (rows[l.row] ||= []).push(l);
  const html = Object.values(rows).map(cells => `<p>${cells.map(c => c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.text)}</a>` : esc(c.text)).join(' <span class="l">·</span> ')}</p>`).join('');
  return `<h2>Story of the season</h2><div class="card story">${html.replace(/\n/g, '<br>')}</div>`;
}

// The season-story blurb for a game, laid out as the front page of a sports section
function newspaper(g, s, tale) {
  const opp = tname(g.opponent).toUpperCase(), sc = `${g.gf}–${g.ga}`;
  const extra = g.ot === 'SO' ? ' IN A SHOOTOUT' : g.ot ? ' IN OVERTIME' : '';
  const won = g.status === 'final' && g.result === 'W', po = !!g.playoff, champ = po && g.championship;
  const title = champ && won;   // won the Stanley Keg
  const head = g.status !== 'final' ? `SQUAWKS VS. ${opp}`
    : title ? 'SQUAWKS WIN THE STANLEY KEG!'
    : won ? `SQUAWKS BEAT ${opp} ${sc}${extra}${po ? '!' : ''}`
    : g.result === 'T' ? `SQUAWKS, ${opp} SKATE TO ${sc} TIE`
    : `SQUAWKS FALL TO ${opp} ${sc}${extra}`;
  const kicker = champ ? 'Championship Final' : po ? 'Playoffs' : 'Regular Season';
  const stars = C.starSlot(g.stars[0]).length ? `${starNames(g.stars[0], ' and ')} named first star${C.starSlot(g.stars[0]).length > 1 ? 's' : ''}${C.starSlot(g.stars[1]).length ? `; ${starNames(g.stars[1], ' and ')} and ${C.starSlot(g.stars[2]).length ? starNames(g.stars[2], ' and ') : '–'} round out the three` : ''}` : '';
  const deck = title ? `Beat ${esc(tname(g.opponent))} ${sc}${extra.toLowerCase()} in the final${stars ? ' · ' + stars : ''}` : stars;
  const d = g.date ? new Date(g.date + 'T12:00:00') : null;
  const dateline = d ? d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '';
  // drop the "5/8 Drunken Masters:" lead-in the season story uses
  const body = tale.map(l => esc(l.text.replace(/^\s*(?:[^\d:]{1,40}?\s)?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?:\s+[^:\-–\d]{1,40}?)?\s*[:\-–]\s*/, '')));
  const watch = tale.filter(l => l.link).map(l => ytInfo(l.link) ? `<button class="vidbtn" data-url="${esc(l.link)}">▶ Watch the game</button>` : `<a href="${esc(l.link)}" target="_blank" rel="noopener">▶ Watch the game ↗</a>`).join(' ');
  const strap = title ? '★ Championship Extra ★' : champ ? 'Championship Edition' : po && won ? '★ Playoff Extra ★' : po ? 'Playoff Edition' : '';
  const photo = g.photo?.src ? `<figure class="np-photo"><img src="${esc(g.photo.src)}" alt="${esc(g.photo.caption || 'Championship photo')}" loading="lazy"><figcaption>${esc(g.photo.caption || '')}</figcaption></figure>` : '';
  const cls = ['paper', po && 'po', won && 'won', champ && 'champ', title && 'title'].filter(Boolean).join(' ');
  return `<article class="${cls}" data-goal="paper">
    ${po && won ? '<div class="confetti" aria-hidden="true"></div>' : ''}
    <header class="mh"><div class="mh-meta"><span>${esc(s.name)}</span><span>${esc(dateline)}</span><span>${esc(s.division)}</span></div>
      ${strap ? `<div class="np-strap">${strap}</div>` : ''}
      <div class="mh-name">The Beer League Telegraph<span>(ed Pass)</span></div>
      <div class="mh-sec"><span>Sports</span></div></header>
    <div class="np-kicker">${kicker}</div>
    <h3 class="np-head">${head}</h3>
    ${title ? `<div class="np-score">${esc(tname('WSQ'))} ${g.gf} <span>·</span> ${esc(tname(g.opponent))} ${g.ga}</div>` : ''}
    ${deck ? `<div class="np-deck">${deck}</div>` : ''}
    ${photo}
    ${body.length ? `<div class="np-body${body.join('').length < 260 ? ' short' : ''}">${body.map((t, k) => `<p${k === 0 ? ' class="lede"' : ''}>${t}</p>`).join('')}</div>` : ''}
    ${watch ? `<div class="np-watch">${watch}</div>` : ''}<div class="vidbox" hidden></div>
  </article>`;
}
// A game's lines, laid out like a lineup card: forward lines, defense pairs, goalies
function lineupCard(g) {
  const lu = g.lineup; if (!lu) return '';
  const num = p => { const e = (IX.seasonById[g.season]?.roster || []).find(x => x.player === p); return e?.number ?? IX.players[p]?.number ?? ''; };
  const slot = (p, pos, extra = '') => p ? `<a class="lu-p${extra}" href="#/player/${esc(p)}"><span class="lu-pos">${pos}</span><span class="lu-num">${num(p) !== '' ? '#' + esc(num(p)) : ''}</span><span class="lu-name">${esc(pname(p))}</span></a>`
    : `<div class="lu-p empty"><span class="lu-pos">${pos}</span><span class="lu-name">—</span></div>`;
  const ord = ['1st', '2nd', '3rd', '4th'];
  const rows = (lines, pos, label) => lines.map((l, i) => l.some(Boolean) ? `<div class="lu-row"><div class="lu-lab">${ord[i]} ${label}</div><div class="lu-slots n${pos.length}">${l.map((p, k) => slot(p, pos[k])).join('')}</div></div>` : '').join('');
  const gs = (lu.g || []).filter(Boolean);
  return `<h2>Lineup</h2><div class="lineup">
    <div class="lu-group"><div class="lu-head">Forwards</div>${rows(lu.f || [], ['LW', 'C', 'RW'], 'line')}</div>
    <div class="lu-group"><div class="lu-head">Defense</div>${rows(lu.d || [], ['LD', 'RD'], 'pair')}</div>
    <div class="lu-group"><div class="lu-head">Goalies</div><div class="lu-row"><div class="lu-lab"></div><div class="lu-slots goalies">${gs.map(p => slot(p, 'G', p === g.goalie && gs.length > 1 ? ' rec' : '')).join('')}</div></div>
      ${gs.length > 1 && g.goalie ? `<p class="small muted lu-note">★ Goalie of record: ${esc(pname(g.goalie))} (credited with the result, goals against and any shutout)</p>` : ''}</div>
  </div>`;
}
function pageGame(id) {
  const g = IX.data.games.find(x => x.id === id); if (!g) return notFound();
  const s = IX.seasonById[g.season]; const gs = IX.gamesBySeason[g.season]; const i = gs.indexOf(g);
  const paired = g.goals.some(x => x.a1);
  const goals = g.goals.map((x, k) => `<li data-goal="${k}" id="goal-${k}">${k + 1}. <b>${plink(x.scorer)}</b>${x.a1 ? ` <span class="muted">from ${plink(x.a1)}${x.a2 ? ', ' + plink(x.a2) : ''}</span>` : ''} ${!x.video ? '<span class="muted small">no video</span>' : ytInfo(x.video) ? `<button class="vidbtn" data-url="${esc(x.video)}">▶ video</button>` : `<a href="${esc(x.video)}" target="_blank" rel="noopener" title="Opens in a new tab">▶ video ↗</a>`}<div class="vidbox" hidden></div></li>`).join('');
  const [m, d] = g.date ? [+g.date.slice(5, 7), +g.date.slice(8, 10)] : [0, 0];
  const tale = (s.story || []).filter(l => new RegExp(`(^|\\D)${m}/${d}(\\D|$)`).test(l.text));
  const stars = ['1st', '2nd', '3rd'];
  return `<p class="small"><a href="#/season/${s.id}">← ${esc(s.name)}</a>${gs[i - 1] ? ` · <a href="#/game/${gs[i - 1].id}">previous game</a>` : ''}${gs[i + 1] ? ` · <a href="#/game/${gs[i + 1].id}">next game</a>` : ''}</p>
  <section class="hero matchup">
    <div class="mu-team"><img class="mu-logo" src="img/logos/secondary.png" alt="WinterSquawks logo"><div class="mu-name">${esc(tname('WSQ'))}</div></div>
    <div class="mu-mid"><div class="big">${score(g)}</div><div>${resPill(g)}</div>${g.shots_for != null ? `<div class="sub">Shots ${g.shots_for}–${g.shots_against}</div>` : ''}
      <div class="sub">${C.fmt.date(g.date)} ${C.fmt.time(g.time)}</div><div class="sub">${g.playoff ? (g.championship ? 'Championship' : 'Playoffs') : 'Regular season'}</div></div>
    <a class="mu-team r" href="#/team/${esc(g.opponent)}">${tlogo(g.opponent, 'mu-logo')}<div class="mu-name">${tchip(g.opponent)}</div></a>
  </section>
  <div class="grid g2">
    <div class="card"><h3>Goals</h3>${goals ? `<ul class="goal-list">${goals}</ul>` : '<p class="muted">No goals logged.</p>'}
      ${g.assists_unpaired?.length ? `<h3 style="margin-top:1rem">Assists ${info("The old sheet didn't record which goal each assist went with.")}</h3><p>${g.assists_unpaired.map(plink).join(', ')}</p>` : ''}
      ${!paired && !g.assists_unpaired?.length && g.goals.length ? '<p class="muted small">No assists recorded.</p>' : ''}</div>
    <div class="card"><h3>Squawk Cup</h3>${C.starPeople(g).length ? g.stars.map((p, k) => C.starSlot(p).length ? `<div>⭐ ${stars[k]}: ${C.starSlot(p).map(plink).join(' & ')}${C.starSlot(p).length > 1 ? ' <span class="muted small">(shared)</span>' : ''}</div>` : '').join('') : '<p class="muted">–</p>'}
      ${shootoutBlock(g)}
      ${g.lineup ? '' : `<h3 style="margin-top:1rem">Lineup</h3><p>${g.goalie ? `🥅 ${plink(g.goalie)} · ` : ''}${g.roster.filter(p => p !== g.goalie).map(plink).join(', ') || '<span class="muted">not recorded</span>'}</p>`}
      ${g.penalties?.length ? `<h3>Penalties</h3><p>${g.penalties.map(p => `${plink(p.player)} (${p.count}, ${p.pim} min)`).join(', ')}</p>` : ''}
      ${g.links?.length ? `<h3>Links</h3><p>${g.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>` : ''}
      ${g.notes ? `<h3>Notes</h3><p>${esc(g.notes)}</p>` : ''}</div>
  </div>
  ${lineupCard(g)}
  ${tale.length || g.photo ? newspaper(g, s, tale) : ''}`;
}

const SCOPES = {
  all: { label: 'All-time', f: () => true },
  video: { label: 'Game-log era (F24 →)', f: s => s.tracking === 'game-log' },
  legacy: { label: 'Pre-video (W22 – S24)', f: s => s.tracking !== 'game-log' },
};
let PL_STATE = { tab: 'sk', scope: 'all', active: false };
function pagePlayers() {
  const sc = SCOPES[PL_STATE.scope];
  const car = C.careers(IX, { includeExcluded: !!sc.inc, seasonFilter: sc.f });
  const filt = arr => PL_STATE.active ? arr.filter(c => C.isActive(IX, c.player)) : arr;
  const span = c => `${c.first}${c.last !== c.first ? '–' + c.last : ''}`;
  const name = { k: 'name', h: 'Player', l: 1, f: c => `${plink(c.player)}${C.isActive(IX, c.player) ? '' : ' <span class="muted small">alum</span>'}`, v: c => pname(c.player) };
  const skCols = [name, { k: 'span', h: 'Seasons', f: c => `${c.seasons} <span class="muted small">${span(c)}</span>`, v: c => c.seasons },
    { k: 'gp', h: 'GP' }, { k: 'g', h: 'G' }, { k: 'a', h: 'A' }, { k: 'pts', h: 'PTS' }, { k: 'ppg', h: 'P/GP', f: c => C.fmt.n2(ppg(c.pts, c.gp)), v: c => ppg(c.pts, c.gp) },
    { k: 'gpg', h: 'G/GP', f: c => C.fmt.n2(ppg(c.g, c.gp)), v: c => ppg(c.g, c.gp) },
    { k: 'cup', h: 'Squawk 🏆' }, { k: 'pim', h: 'PIM' }];
  const gkCols = [name, { k: 'span', h: 'Seasons', f: c => `${c.seasons} <span class="muted small">${span(c)}</span>`, v: c => c.seasons },
    { k: 'gp', h: 'GP' }, { k: 'w', h: 'W' }, { k: 'ga', h: 'GA' }, { k: 'gaa', h: 'GAA', f: c => C.fmt.n2(c.gp ? c.ga / c.gp : null), v: c => c.gp ? c.ga / c.gp : null },
    { k: 'so', h: 'SO', title: 'Game-log era only' }, { k: 'sv', h: 'SV%', f: svCell, v: c => c.sa ? 1 - c.gaS / c.sa : null, title: 'Games without shot data assume the league average shots per team per game (marked *)' },
    { k: 'a', h: 'A' }, { k: 'cup', h: 'Squawk 🏆' }];
  const body = PL_STATE.tab === 'sk' ? table('car-sk', skCols, filt(car.skaters), { k: 'pts', asc: false }) : PL_STATE.tab === 'gk' ? table('car-gk', gkCols, filt(car.goalies), { k: 'gp', asc: false }) : shootoutTables(filt);
  return `${playersBanner()}<h1>Players ${info('Squawk 🏆 points start in F24, penalties in F25. Before F24, games played are what the old league site listed.')}</h1>
  <div class="tabs"><button data-pl-tab="sk" class="${PL_STATE.tab === 'sk' ? 'on' : ''}">Skaters</button><button data-pl-tab="gk" class="${PL_STATE.tab === 'gk' ? 'on' : ''}">Goalies</button><button data-pl-tab="so" class="${PL_STATE.tab === 'so' ? 'on' : ''}">Shootouts</button></div>
  <div class="controls"><label>Scope <select id="pl-scope">${Object.entries(SCOPES).map(([k, v]) => `<option value="${k}" ${k === PL_STATE.scope ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
  <label><input type="checkbox" id="pl-active" ${PL_STATE.active ? 'checked' : ''}> Current roster only</label></div>
  ${body}`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pl-tab]'); if (b) { PL_STATE.tab = b.dataset.plTab; route(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'pl-scope') { PL_STATE.scope = e.target.value; route(); }
  if (e.target.id === 'pl-active') { PL_STATE.active = e.target.checked; route(); }
});

// The average Squawks skater and goalie: the mean of every player's career totals (alumni included).
function playersBanner() {
  const car = C.careers(IX);
  const sk = car.skaters.filter(c => c.gp > 0), gk = car.goalies.filter(c => c.gp > 0);
  const m = (arr, f) => avg(arr.map(f));
  const n2 = a => a ? a.v.toFixed(2) : '–', n3 = a => a ? a.v.toFixed(3).replace(/^0/, '') : '–';
  return wsqBanner(`The average Squawk ${info(`Mean of each player\'s career totals: ${sk.length} skaters and ${gk.length} goalies, alumni included. Squawk 🏆 points count from Fall 2024 and PIM from Fall 2025, so players from before then add zeros. GAA is the mean of each goalie\'s career GAA. SV% is pooled: all goalies\' saves ÷ all their shots against; games without shot data assume the league average of ${C.avgTeamShots(IX.data).toFixed(1)} shots per team per game. Shutouts count from Fall 2024.`)}`, [
    { title: 'Skater', items: [{ k: 'Seasons', v: f1(m(sk, c => c.seasons)) }, { k: 'GP', v: f1(m(sk, c => c.gp)) }, { k: 'G', v: f1(m(sk, c => c.g)) }, { k: 'A', v: f1(m(sk, c => c.a)) }, { k: 'PIM', v: f1(m(sk, c => c.pim)) }, { k: 'Squawk 🏆', v: f1(m(sk, c => c.cup)) }] },
    { title: 'Goalie', items: [{ k: 'Seasons', v: f1(m(gk, c => c.seasons)) }, { k: 'GP', v: f1(m(gk, c => c.gp)) }, { k: 'W', v: f1(m(gk, c => c.w)) }, { k: 'GAA', v: n2(m(gk, c => c.ga / c.gp)) },
      { k: 'SV%', v: (sa => sa ? (1 - gk.reduce((n, c) => n + c.gaS, 0) / sa).toFixed(3).replace(/^0/, '') : '–')(gk.reduce((n, c) => n + c.sa, 0)) }, { k: 'SO', v: f1(m(gk, c => c.so)) }, { k: 'Squawk 🏆', v: f1(m(gk, c => c.cup)) }] },
  ]);
}
// A player with several photos (player.photos) gets one picked at random each time the page loads. The pick is kept for
// the rest of the visit, so the same person shows the same photo on every page until the next reload.
const PHOTO_PICK = new Map();
function pickPhoto(p) {
  if (!p?.photos?.length) return null;
  if (!PHOTO_PICK.has(p.id)) PHOTO_PICK.set(p.id, p.photos[Math.floor(Math.random() * p.photos.length)]);
  return PHOTO_PICK.get(p.id);
}
function defaultPhoto(p) { const d = IX.data.meta.default_photos || {}; return p.goalie || p.position === 'G' ? d.goalie : d.skater; }
// Player page photo: the random pick from player.photos (see pickPhoto); if none are listed, look for
// img/players/<id>.jpg and <id>-alt.jpg and pick one of those that exist.
function loadPlayerPhoto(p) {
  const cands = p.photos?.length ? [pickPhoto(p)] : [`img/players/${p.id}.jpg`, `img/players/${p.id}-alt.jpg`];
  const ok = src => new Promise(res => { const i = new Image(); i.onload = () => res(src); i.onerror = () => res(null); i.src = src; });
  Promise.all(cands.map(ok)).then(found => {
    const have = found.filter(Boolean); if (!have.length) return;
    const el = document.getElementById('pphoto'); if (el) el.src = have[Math.floor(Math.random() * have.length)];
  });
}
function pagePlayer(pid) {
  const p = P(pid); if (!p) return notFound();
  const car = C.careers(IX, { includeExcluded: true });
  const sk = car.skaters.find(c => c.player === pid), gk = car.goalies.find(c => c.player === pid);
  const counted = C.careers(IX); const skc = counted.skaters.find(c => c.player === pid), gkc = counted.goalies.find(c => c.player === pid);
  const cards = [];
  const soT = C.shootoutTotals(IX); const soS = soT.skaters.find(c => c.player === pid), soG = soT.goalies.find(c => c.player === pid);
  if (skc) cards.push(['Games', skc.gp], ['Goals', skc.g], ['Assists', skc.a], ['Points', skc.pts], ['P/GP', C.fmt.n2(ppg(skc.pts, skc.gp))], ['Squawk 🏆', skc.cup]);
  if (soS) cards.push(['Shootout goals', soS.g]);
  if (soG) cards.push(['Shootout saves', `${soG.saves}/${soG.saves + soG.ga}`]);
  if (gkc) { cards.push(['Goalie GP', gkc.gp], ['Wins', gkc.w], ['GAA', C.fmt.n2(gkc.gp ? gkc.ga / gkc.gp : null)]); if (gkc.lines.some(l => l.verified)) cards.push(['Shutouts (F24 →)', gkc.so]); }
  const champs = (skc?.champs || gkc?.champs || 0), pres = (skc?.pres || gkc?.pres || 0);
  const skRows = (sk?.lines || []).map(l => ({ ...l, s: IX.seasonById[l.season] }));
  const gkRows = (gk?.lines || []).map(l => ({ ...l, s: IX.seasonById[l.season] }));
  const sCol = { k: 'season', h: 'Season', l: 1, f: r => `${slink(r.season)} ${r.s.champion ? '🏆' : ''}${r.s.presidents ? '🥇' : ''}`, v: r => r.s.year * 10 + C.TERM_ORDER[r.season[0]] };
  const log = [];
  for (const s of IX.seasons) for (const g of (IX.gamesBySeason[s.id] || []).filter(C.final)) {
    if (!g.roster.includes(pid) || C.isBackupGoalie(g, pid)) continue;
    const gl = g.goals.filter(x => x.scorer === pid); const a = C.gameAssists(g).filter(x => x === pid).length;
    const star = C.starRank(g, pid);
    log.push({ g, G: gl.length, A: a, vids: g.goals.map((x, k) => ({ x, k })).filter(o => o.x.scorer === pid && o.x.video), star, goalie: g.goalie === pid });
  }
  return `<section class="hero has-photo"><img class="pphoto" id="pphoto" src="${esc(defaultPhoto(p))}" alt="${esc(p.name)}"><div style="flex:1"><h1>${esc(p.name)}</h1><div class="sub">${p.number ? '#' + esc(p.number) + ' · ' : ''}${esc(p.position || (p.goalie ? 'G' : ''))}${p.nicknames?.length ? ' · "' + p.nicknames.map(esc).join('", "') + '"' : ''} · ${C.isActive(IX, pid) ? 'Active' : 'Alumni'}${p.sub ? ' · Sub goalie' : ''}</div></div>
  <div class="trophies stacked">${champs ? `<div title="Stanley Keg championships">${'🏆'.repeat(champs)}</div>` : ''}${pres ? `<div title="President's Trophies">${'🥇'.repeat(pres)}</div>` : ''}</div></section>
  <div class="grid g4">${cards.map(([k, v]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
  ${skRows.length ? `<h2>Skater, season by season</h2>${table('ps-' + pid, [sCol, { k: 'number', h: '#', f: r => r.number ?? '' }, { k: 'gp', h: 'GP' }, { k: 'g', h: 'G' }, { k: 'a', h: 'A' }, { k: 'pts', h: 'PTS' }, { k: 'ppg', h: 'P/GP', f: r => C.fmt.n2(ppg(r.pts, r.gp)), v: r => ppg(r.pts, r.gp) }, { k: 'cup', h: 'Squawk 🏆', f: r => r.verified ? r.cup : '–' }, { k: 'pim', h: 'PIM', f: r => r.verified ? r.pim : '–' }, { k: 'vg', h: '▶ G', f: r => r.verified ? r.vg : '–' }], skRows, { k: 'season', asc: true })}` : ''}
  ${gkRows.length ? `<h2>Goalie, season by season</h2>${table('pg-' + pid, [sCol, { k: 'gp', h: 'GP' }, { k: 'w', h: 'W' }, { k: 'l', h: 'L', f: r => r.l ?? '–' }, { k: 'ga', h: 'GA' }, { k: 'gaa', h: 'GAA', f: r => C.fmt.n2(r.gp ? r.ga / r.gp : null) }, { k: 'so', h: 'SO', f: r => r.so ?? '–' }], gkRows, { k: 'season', asc: true })}` : ''}
  ${log.length ? `<h2>Game log (F24 →)</h2>${table('pl-' + pid, [
    { k: 'date', h: 'Date', l: 1, f: r => glink(r.g, C.fmt.date(r.g.date)), v: r => r.g.date }, { k: 'opp', h: 'Opponent', l: 1, f: r => tchip(r.g.opponent) + (r.g.playoff ? ' <span class="pill champ">PO</span>' : '') },
    { k: 'res', h: 'Result', f: r => `${resPill(r.g)} ${score(r.g)}` }, { k: 'G', h: 'G' }, { k: 'A', h: 'A' }, { k: 'pts', h: 'PTS', f: r => r.G + r.A, v: r => r.G + r.A },
    { k: 'star', h: '⭐', f: r => r.star >= 0 ? ['1st', '2nd', '3rd'][r.star] : '', v: r => r.star >= 0 ? 3 - r.star : 0 }, { k: 'v', h: 'Videos', l: 1, f: r => (r.goalie ? '🥅 ' : '') + r.vids.map(o => ytInfo(o.x.video) ? `<a class="vid" href="#/game/${esc(r.g.id)}/v${o.k}" title="Watch on the game page">▶</a>` : vidIcon(o.x.video)).join(' ') }], log, { k: 'date', asc: false })}` : ''}
  ${p.links?.length ? `<p class="small">Links: ${p.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.season)} profile</a>`).join(' · ')}</p>` : ''}`;
}

function pageRecords() {
  const car = C.careers(IX);
  const lb = (arr, k, f = v => v, n = 10, min = null) => arr.filter(c => min ? min(c) : true).sort((a, b) => b[k] - a[k]).slice(0, n).map((c, i) => `<tr><td class="l">${i + 1}. ${plink(c.player)}</td><td>${f(c[k], c)}</td></tr>`).join('');
  const box = (title, rows) => `<div class="tw"><table><thead><tr><th class="l">${title}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  car.skaters.forEach(c => { c.ppg = c.gp ? c.pts / c.gp : 0; });
  // leader card(s) shown above a ranking: everyone tied for #1 gets their photo
  const photoOf = p => pickPhoto(p) || defaultPhoto(p);
  const leaders = (rows, pid, val, fmt = v => v, note = () => '') => {
    if (!rows.length) return '';
    const best = fmt(val(rows[0]), rows[0]);
    const tied = rows.filter(r => fmt(val(r), r) === best);
    if (tied.length > 3) return `<div class="rec-leader tie many"><b>${best}</b><span class="small">${tied.length} players tied</span></div>`;
    return `<div class="rec-leader${tied.length > 1 ? ' tie' : ''}">${tied.map(r => { const p = P(pid(r)); if (!p) return ''; const n = note(r);
      return `<div class="rec-person"><a href="#/player/${p.id}"><img src="${esc(photoOf(p))}" alt="${esc(p.name)}"></a><a class="nm" href="#/player/${p.id}">${esc(p.name)}</a>${n ? `<span class="muted small">${n}</span>` : ''}</div>`; }).join('')}
      <b>${best}</b>${tied.length > 1 ? '<span class="small">tied</span>' : ''}</div>`;
  };
  const rbox = (title, leaderHtml, table) => `<div class="rec-box"><div class="rec-title">${title}</div>${leaderHtml}${table}</div>`;
  const lbox = (title, arr, k, f = v => v, min = null) => {
    const rows = arr.filter(c => min ? min(c) : true).sort((a, b) => b[k] - a[k]);
    return rbox(title, leaders(rows, r => r.player, r => r[k], f), box('Top 10', lb(arr, k, f, 10, min)));
  };
  // single season
  const ss = []; for (const s of IX.seasons) for (const e of C.seasonPeople(IX, s)) { const l = C.skaterSeasonLine(IX, s, e); if (l) ss.push({ player: e, season: s.id, ...l }); }
  const ssSorted = k => [...ss].sort((a, b) => b[k] - a[k]);
  const sbox = (title, k) => rbox(title, leaders(ssSorted(k), r => r.player, r => r[k], v => v, r => slink(r.season)), box('Top 10', sb(k)));
  const sb = (k) => ssSorted(k).slice(0, 10).map((c, i) => `<tr><td class="l">${i + 1}. ${plink(c.player)} <span class="muted small">${c.season}</span></td><td>${c[k]}</td></tr>`).join('');
  // single game
  const sg = []; for (const g of IX.data.games.filter(C.final)) for (const p of g.roster) { if (p === g.goalie || C.isBackupGoalie(g, p)) continue; const G = g.goals.filter(x => x.scorer === p).length, A = C.gameAssists(g).filter(x => x === p).length; if (G + A) sg.push({ p, g, G, A, PTS: G + A }); }
  const sgSorted = k => [...sg].sort((a, b) => b[k] - a[k] || (b.g.date > a.g.date ? 1 : -1));
  const gbox = (title, k) => rbox(title, leaders(sgSorted(k), r => r.p, r => r[k], v => v, r => glink(r.g, C.fmt.date(r.g.date) + ' v ' + r.g.opponent)), box('Top 8', gb(k)));
  const gb = k => sgSorted(k).slice(0, 8).map((c, i) => `<tr><td class="l">${i + 1}. ${plink(c.p)} <span class="muted small">${glink(c.g, C.fmt.date(c.g.date) + ' v ' + c.g.opponent)}</span></td><td>${c[k]}</td></tr>`).join('');
  const fg = IX.data.games.filter(C.final);
  const wins = [...fg].sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga)).slice(0, 5).map(g => `<tr><td class="l">${glink(g, `${C.fmt.date(g.date)} vs ${tchip(g.opponent)}`)}</td><td>${g.gf}–${g.ga}</td></tr>`).join('');
  // streaks over every logged game in order, keeping every run that ties the longest
  const ordered = IX.seasons.flatMap(s => (IX.gamesBySeason[s.id] || []).filter(C.final));
  const runs = test => { let cur = []; const out = []; for (const g of ordered) { if (test(g)) cur.push(g); else { if (cur.length) out.push(cur); cur = []; } } if (cur.length) out.push(cur);
    const n = Math.max(0, ...out.map(r => r.length)); return { n, spans: out.filter(r => r.length === n && n > 0) }; };
  const ongoing = r => r[r.length - 1] === ordered[ordered.length - 1];
  const span = r => `${glink(r[0], C.fmt.date(r[0].date))} – ${glink(r[r.length - 1], C.fmt.date(r[r.length - 1].date))}${ongoing(r) ? ' <span class="pill champ">active</span>' : ''}`;
  const winRun = runs(g => g.result === 'W'), unbeaten = runs(g => g.result !== 'L' && g.result !== 'OTL'), loseRun = runs(g => g.result === 'L' || g.result === 'OTL');
  // banner: single-season records (with photos) and the three team streaks (with the opponents' logos, in order)
  const ssTop = k => { const rows = ssSorted(k); if (!rows.length) return null; const top = rows.filter(r => r[k] === rows[0][k]); return { v: rows[0][k], top }; };
  const recItem = (label, k) => { const t = ssTop(k); if (!t) return { k: label, v: '–' };
    return { k: label, v: t.v, cls: 'hb-rec', pre: `<div class="hb-photos">${t.top.slice(0, 3).map(r => { const p = P(r.player); return p ? `<a href="#/player/${p.id}" title="${esc(p.name)}"><img src="${esc(photoOf(p))}" alt="${esc(p.name)}"></a>` : ''; }).join('')}</div>`,
      s: t.top.map(r => `${plink(r.player)} ${slink(r.season)}`).join('<br>') }; };
  const strip = (r, grey) => `<div class="hb-strip">${r.map(g => `<a href="#/game/${g.id}" class="${grey && grey(g) ? 'gs' : ''}" title="${esc(C.fmt.date(g.date))} vs ${esc(tname(g.opponent))}: ${g.result} ${g.gf}–${g.ga}">${tlogo(g.opponent, 'tlogo')}</a>`).join('')}</div>`;
  const streakItem = (label, x, grey, cls = '') => ({ k: label, v: x.n ? `<span class="${cls}">${x.n}</span>` : '–', cls: 'hb-streak',
    s: x.spans.map(span).join('<br>'), post: x.spans.map(r => strip(r, grey)).join('') });
  const banner = wsqBanner(`Records ${info('Single-season records cover every season. Streaks run over every logged game, Fall 2024 on, oldest to newest; a losing streak counts OT and shootout losses, an unbeaten run counts wins and ties (tied games show greyed-out logos).')}`, [
    { title: 'Single-season records', items: [recItem('Points', 'pts'), recItem('Goals', 'g'), recItem('Assists', 'a')] },
    { title: 'Streaks <span class="hb-since">since F24</span>', items: [streakItem('Longest win streak', winRun), streakItem('Longest unbeaten run', unbeaten, g => g.result === 'T'), streakItem('Longest losing streak', loseRun, null, 'strk sL')] },
  ]);
  const losses = [...fg].filter(g => g.ga > g.gf).sort((a, b) => (b.ga - b.gf) - (a.ga - a.gf) || (b.date > a.date ? 1 : -1)).slice(0, 5).map(g => `<tr><td class="l">${glink(g, `${C.fmt.date(g.date)} vs ${tchip(g.opponent)}`)}</td><td>${g.gf}–${g.ga}</td></tr>`).join('');
  return `${banner}<h1>Records</h1>
  <h2>Career</h2><div class="grid rec4">${lbox('Points', car.skaters, 'pts')}${lbox('Goals', car.skaters, 'g')}${lbox('Assists', car.skaters, 'a')}${lbox(`Points per game (<span class="has-tip" tabindex="0" data-tip="3 Full Seasons">${C.PPG_MIN_GP}+ GP</span>)`, car.skaters, 'ppg', v => v.toFixed(2), c => c.gp >= C.PPG_MIN_GP)}${lbox('Games played', car.skaters, 'gp')}${lbox('Squawk 🏆 points', car.skaters, 'cup')}${lbox('Penalty minutes', car.skaters, 'pim')}${lbox('Goalie wins', car.goalies, 'w')}</div>
  <h2>Single season</h2><div class="grid rec3">${sbox('Points', 'pts')}${sbox('Goals', 'g')}${sbox('Assists', 'a')}</div>
  <h2>Single game (F24 →)</h2><div class="grid rec3">${gbox('Points', 'PTS')}${gbox('Goals', 'G')}${gbox('Assists', 'A')}</div>
  <h2>Team (F24 →)</h2><div class="grid g2 team-rec">${box('Biggest wins', wins)}${box('Biggest losses', losses)}</div>`;
}

// ---------- opponents ----------
// Game-by-game order exists from Fall 2024 (the game log). A loss in OT or a shootout counts as a loss; a tie ends a streak.
const oppRes = g => g.result === 'W' ? 'W' : g.result === 'T' ? 'T' : 'L';
const logGames = () => IX.data.games.filter(C.final).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
function longestRuns(games) {   // longest W and L runs, oldest to newest
  const best = { W: null, L: null }; let cur = null;
  for (const g of games) {
    const r = oppRes(g);
    if (cur && cur.r === r) { cur.n++; cur.to = g; } else cur = { r, n: 1, from: g, to: g };
    if (best[r] !== undefined && (!best[r] || cur.n > best[r].n)) best[r] = { ...cur };
  }
  return best;
}
function currentRun(games) {   // newest first
  const r = games.length ? oppRes(games.at(-1)) : null; let n = 0;
  for (let i = games.length - 1; i >= 0 && oppRes(games[i]) === r; i--) n++;
  return r ? { r, n, all: n === games.length } : null;
}
let OPP_STATE = { era: 'all', split: 'all' };   // era: all | log; split: all (regular + playoffs) | reg | po
function opponentsBanner() {
  const tot = IX.seasons.map(seasonSummary).reduce((a, x) => { for (const p of ['reg', 'po']) for (const k of ['w', 'l', 't', 'otl']) a[p][k] += x.rec[p][k]; return a; },
    { reg: { w: 0, l: 0, t: 0, otl: 0 }, po: { w: 0, l: 0, t: 0, otl: 0 } });
  const rec = r => `${r.w}-${r.l}-${r.t}-${r.otl}`, all = { w: tot.reg.w + tot.po.w, l: tot.reg.l + tot.po.l, t: tot.reg.t + tot.po.t, otl: tot.reg.otl + tot.po.otl };
  const gs = logGames(), any = longestRuns(gs);
  const range = x => `${C.fmt.date(x.from.date)} – ${C.fmt.date(x.to.date)}`;
  // longest run against one opponent (every team that shares the longest)
  const per = {}; for (const g of gs) (per[g.opponent] ||= []).push(g);
  const vsOne = r => { let n = 0, who = []; for (const [o, list] of Object.entries(per)) { const b = longestRuns(list)[r]; if (!b) continue; if (b.n > n) { n = b.n; who = [o]; } else if (b.n === n) who.push(o); } return n ? { n, who } : null; };
  const one = (r) => { const x = vsOne(r); return x ? { v: `${x.n} <span class="hb-logos">${x.who.map(o => `<a href="#/team/${esc(o)}" title="vs ${esc(tname(o))}">${tlogo(o, 'tlogo')}</a>`).join('')}</span>`, s: x.who.length === 1 ? `vs ${esc(tname(x.who[0]))}` : `vs ${x.who.length} teams` } : { v: '–' }; };
  const w1 = one('W'), l1 = one('L');
  return wsqBanner(`All-time record ${info('W-L-T-OTL. Records cover every season. Streaks can only be measured from Fall 2024 on, where games are logged one by one; an OT or shootout loss counts as a loss and a tie ends a streak.')}`, [
    { title: 'Record', items: [{ k: 'Overall', v: rec(all) }, { k: 'Regular season', v: rec(tot.reg) }, { k: 'Playoffs', v: rec(tot.po) }] },
    { title: 'Longest streaks <span class="hb-since">since F24</span>', items: [
      { k: 'Winning', v: any.W ? any.W.n : '–', s: any.W ? range(any.W) : '' }, { k: 'Losing', v: any.L ? `<span class="strk sL">${any.L.n}</span>` : '–', s: any.L ? range(any.L) : '' },
      { k: 'Winning vs one team', ...w1 }, { k: 'Losing vs one team', ...l1, v: l1.v.replace(/^(\d+)/, '<span class="strk sL">$1</span>') }] },
  ]);
}
function pageOpponents() {
  const era = OPP_STATE.era, split = OPP_STATE.split;
  const gs = logGames().filter(g => split === 'all' || (split === 'po') === !!g.playoff);
  const blank = o => ({ opp: o, reg: { w: 0, l: 0, t: 0, otl: 0, gf: 0, ga: 0 }, po: { w: 0, l: 0, t: 0, otl: 0, gf: 0, ga: 0 }, sf: 0, gfS: 0, shots: 0, games: [], prior: 0 });
  const rows = {}, row = o => rows[o] ||= blank(o);
  const addGame = (x, g) => { const p = g.playoff ? x.po : x.reg; p[{ W: 'w', L: 'l', T: 't', OTL: 'otl' }[g.result]]++; p.gf += g.gf; p.ga += g.ga; };
  // the old hand-kept table runs through Summer 2026; the game log adds every season after it
  const legacyEnd = 'S26', after = id => C.seasonSort({ id }, { id: legacyEnd }) > 0;
  if (era === 'all') for (const h of IX.data.legacy.head_to_head) { const x = row(h.opponent);
    for (const k of ['w', 'l', 't', 'otl', 'gf', 'ga']) x.reg[k] += h.regular[k] || 0; for (const k of ['w', 'l', 'otl', 'gf', 'ga']) x.po[k] += h.playoffs[k] || 0; }
  for (const g of gs) { const x = row(g.opponent); x.games.push(g);
    if (era === 'log' || after(g.season)) addGame(x, g);
    if (g.shots_for != null) { x.sf += g.shots_for; x.gfS += g.gf; x.shots++; } }
  // earlier meetings than the log: from the old table (its games minus the logged games through S26)
  for (const h of IX.data.legacy.head_to_head) { const x = row(h.opponent), n = (split !== 'po' ? ['w', 'l', 't', 'otl'].reduce((a, k) => a + (h.regular[k] || 0), 0) : 0) + (split !== 'reg' ? ['w', 'l', 'otl'].reduce((a, k) => a + (h.playoffs[k] || 0), 0) : 0);
    x.prior = Math.max(0, n - x.games.filter(g => !after(g.season)).length); }
  const parts = x => split === 'all' ? [x.reg, x.po] : [x[split]];
  const T = x => { const o = { w: 0, l: 0, t: 0, otl: 0, gf: 0, ga: 0 }; for (const p of parts(x)) for (const k in o) o[k] += p[k] || 0; return o; };
  const gp = x => { const t = T(x); return t.w + t.l + t.t + t.otl; };
  const list = Object.values(rows).filter(x => gp(x) > 0);
  const sgn = n => (n > 0 ? '+' : '') + n;
  const pct = x => gp(x) ? (2 * T(x).w + T(x).t + T(x).otl) / (2 * gp(x)) : null;
  const strk = x => { const c = currentRun(x.games); if (!c) return null; return { ...c, open: c.all && x.prior > 0 }; };
  const cols = [
    { k: 'opp', h: 'Opponent', l: 1, f: x => `${tlogo(x.opp, 'tlogo sm')} ${tlink(x.opp)}`, v: x => tname(x.opp) },
    { k: 'gp', h: 'GP', f: gp, v: gp }, { k: 'w', h: 'W', f: x => T(x).w, v: x => T(x).w }, { k: 'l', h: 'L', f: x => T(x).l, v: x => T(x).l },
    { k: 't', h: 'T', f: x => T(x).t, v: x => T(x).t }, { k: 'otl', h: 'OTL', f: x => T(x).otl, v: x => T(x).otl },
    // Win% in every view; Pt% too, except in the playoffs (no points there)
    { k: 'wpct', h: 'Win%', title: 'Win percentage: W ÷ GP', f: x => C.fmt.n3(gp(x) ? T(x).w / gp(x) : null), v: x => gp(x) ? T(x).w / gp(x) : null },
    ...(split === 'po' ? [] : [{ k: 'pct', h: 'Pt%', title: 'Points percentage: (2 × W + T + OTL) ÷ (2 × GP)', f: x => C.fmt.n3(pct(x)), v: pct }]),
    { k: 'gf', h: 'GF', f: x => T(x).gf, v: x => T(x).gf }, { k: 'ga', h: 'GA', f: x => T(x).ga, v: x => T(x).ga },
    { k: 'dif', h: 'Diff', f: x => sgn(T(x).gf - T(x).ga), v: x => T(x).gf - T(x).ga },
    { k: 'shp', h: 'SH%', title: 'Shooting percentage: goals ÷ shots on goal, in games with shot data (Fall 2024 on)', f: x => x.sf ? (x.gfS / x.sf * 100).toFixed(1) : '–', v: x => x.sf ? x.gfS / x.sf : null },
    { k: 'strk', h: 'STRK', title: 'Current streak against this team, newest first, from the game log (Fall 2024 on). An OT or shootout loss is a loss; a tie ends a streak.',
      f: x => { const c = strk(x); return c ? `<span class="strk s${c.r}">${c.r}${c.n}</span>` : '–'; }, v: x => { const c = strk(x); return c ? (c.r === 'W' ? 1 : c.r === 'L' ? -1 : 0) * c.n : null; } },
    { k: 'last', h: 'Last meeting', l: 1, f: x => x.games.length ? `${glink(x.games.at(-1), C.fmt.date(x.games.at(-1).date))} ${resPill(x.games.at(-1))} ${score(x.games.at(-1))}` : '<span class="muted">before F24</span>', v: x => x.games.at(-1)?.date || '' },
  ];
  const note = era === 'all'
    ? `${info(esc(IX.data.legacy.head_to_head_note) + ' Through Summer 2026, kept as it was; Fall 2026 on comes from the game log. SH%, STRK and Last meeting come from the game log (Fall 2024 on).' + (IX.data.legacy.anomalies?.length ? `<br><br><b>${esc(IX.data.legacy.anomalies[0])}</b><br>${IX.data.legacy.anomalies.slice(1).map(esc).join('<br>')}` : ''))}`
    : info('Every game in the game log, Fall 2024 on.');
  const btn = (k, v, label) => `<button data-opp-${k}="${v}" class="${OPP_STATE[k] === v ? 'on' : ''}">${label}</button>`;
  return `${opponentsBanner()}<h1>Opponents</h1>
  <div class="tabs">${btn('era', 'all', 'All time')}${btn('era', 'log', 'Game-log era (F24 →)')} ${note}</div>
  <div class="tabs">${btn('split', 'all', 'All games')}${btn('split', 'reg', 'Regular season')}${btn('split', 'po', 'Playoffs')}</div>
  ${table(`opp-${era}-${split}`, cols, list, { k: 'gp', asc: false })}`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-opp-era],[data-opp-split]'); if (!b) return;
  if (b.dataset.oppEra) OPP_STATE.era = b.dataset.oppEra; else OPP_STATE.split = b.dataset.oppSplit; route(); });

// ---------- trophy case data ----------
const shortSeason = id => ({ W: 'W', S: 'S', F: 'F' }[id[0]] || '') + id.slice(1);
// every logo a team has; the Squawks have three, so their engravings take turns with them
const teamLogos = code => code === 'WSQ' ? ['img/logos/primary.png', 'img/logos/alternate.png', 'img/logos/secondary.png'] : [].concat((IX.data.team_logos || {})[code] || []);
function kegChampions() {
  const seenWins = {};
  return [...(IX.data.awards || [])].filter(a => a.stanley_keg).sort((a, b) => C.seasonSort({ id: a.season }, { id: b.season })).map(a => {
    const s = IX.seasonById[a.season], team = a.stanley_keg;
    // names: an engraving list saved with the award, otherwise (for the Squawks) the season roster, captain marked like the real Cup
    let names = (a.keg_roster || []).map(t => ({ text: t, note: t.trim().split(/\s+/).length > 4 })) /* a long line is a note, not a name */, captain = a.keg_captain ? { text: a.keg_captain } : null;
    if (!names.length && team === 'WSQ') {
      const ros = s?.roster || [], cap = ros.find(e => (e.tags || []).includes('C'));
      if (cap) captain = { text: pname(cap.player), href: `#/player/${cap.player}` };
      names = ros.filter(e => e !== cap).map(e => ({ text: pname(e.player), href: `#/player/${e.player}` }));
    }
    const logos = teamLogos(team), turn = (seenWins[team] = (seenWins[team] ?? -1) + 1), [bg, fg] = C.teamColor(IX.data, team);
    return { season: a.season, name: s?.name || a.season, short: shortSeason(a.season), team, teamName: tname(team), captain, names,
      sticker: { code: team, name: tname(team), bg, fg, logo: logos.length ? logos[turn % logos.length] : null } };
  });
}
function kegStickers(champs) {
  const seen = []; for (const c of champs) if (!seen.includes(c.team)) seen.push(c.team);
  return seen.map(code => { const [bg, fg] = C.teamColor(IX.data, code); return { code, name: tname(code), bg, fg, logo: code === 'WSQ' ? 'img/logos/primary.png' : (IX.data.team_logos || {})[code] || null }; });
}
// Art Ross / "Rocket" Richard winners, oldest to newest; a Squawks winner links to their page and shows their photo
function awardWinners(k) {
  return [...(IX.data.awards || [])].map(a => ({ season: a.season, x: C.trophyWinner(IX.data, a.season, k) })).filter(a => a.x).sort((a, b) => C.seasonSort({ id: a.season }, { id: b.season })).map(({ season, x }) => {
    const p = IX.data.players.find(pl => pl.name.toLowerCase() === x.name.toLowerCase() && (x.team === 'WSQ' || !x.team));
    return { season, seasonName: IX.seasonById[season]?.name || season, short: shortSeason(season), name: x.name, value: x.value,
      team: x.team, teamName: tname(x.team), wsq: x.team === 'WSQ', href: p ? `#/player/${p.id}` : null,
      ...(([bg, fg]) => ({ bg, fg, rim: bg.toLowerCase() === '#ffffff' ? fg : '#121417' }))(C.teamColor(IX.data, x.team)) };
  });
}
// Squawk 🏆 winners of finished seasons, oldest to newest; a tie lists every player who shares it
function cupWinners() {
  return IX.seasons.filter(s => s.tracking === 'game-log' && (IX.gamesBySeason[s.id] || []).length && (IX.gamesBySeason[s.id] || []).every(C.final))
    .map(s => ({ s, t: seasonSummary(s).cup })).filter(x => x.t?.who?.length)
    .map(({ s, t }) => ({ id: s.id, name: s.name, who: t.who.map(pid => ({ pid, name: pname(pid), v: t.v })) }));
}
// Front pages of every Stanley Keg final the Squawks won, oldest first, for the frames on the trophy case wall
function champPapers() {
  return IX.data.games.filter(g => g.championship && g.status === 'final' && g.result === 'W' && (!g.team || g.team === 'WSQ'))
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((g, n) => {
      // the finals before this one, newest first: a win right before makes it back-to-back; a run of losses to the
      // same team makes it the one where they finally beat them
      const prev = IX.data.games.filter(x => x.championship && x.status === 'final' && (x.date || '') < (g.date || '')).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      let streak = 1; while (prev[streak - 1]?.result === 'W') streak++;
      let lostTo = 0; while (streak === 1 && prev[lostTo] && prev[lostTo].result !== 'W' && prev[lostTo].opponent === g.opponent) lostTo++;
      return { id: g.id, season: IX.seasonById[g.season]?.name || g.season, date: g.date, opp: tname(g.opponent), oppCode: g.opponent, gf: g.gf, ga: g.ga, ot: g.ot || '',
        photo: g.photo?.src || null, star: C.starSlot(g.stars?.[0]).length ? C.starSlot(g.stars[0]).map(pname).join(' & ') : null, streak, lostTo, first: n === 0 };
    });
}
function trophyData() {
  const champions = kegChampions();
  return {
    champions, stickers: kegStickers(champions), wsqWins: champions.filter(c => c.team === 'WSQ').length,
    presidents: IX.seasons.filter(s => s.presidents).map(s => ({ id: s.id, name: s.name, record: C.fmt.rec4(seasonSummary(s).rec.reg) })),
    runnerUps: IX.seasons.filter(s => s.runner_up).map(s => ({ id: s.id, name: s.name })),
    artRoss: awardWinners('art_ross'), rocket: awardWinners('rocket'), cups: cupWinners(), papers: champPapers(),
  };
}
document.addEventListener('click', e => {
  if (e.target.closest('#tc-keg')) { const ch = kegChampions(); TR.openKeg(ch, kegStickers(ch)); }
  const t = e.target.closest('[data-trophy]');
  if (!t) return;
  if (t.dataset.trophy === 'ross') TR.openTrophy('ross', awardWinners('art_ross'), 'Art Ross Trophy · points leaders');
  else if (t.dataset.trophy === 'pucks') TR.openTrophy('pucks', cupWinners(), 'Squawk 🏆 winners · Squawk Cup points');
  else if (t.dataset.trophy === 'tv') TR.openTV();
  else TR.openTrophy('rocket', awardWinners('rocket'), '"Rocket" Richard Trophy · goal leaders');
});

function pageTrophies() {
  const A = [...IX.data.awards].sort((a, b) => C.seasonSort({ id: a.season }, { id: b.season })).reverse();
  const hl = c => tchip(c), tw = (r, k) => C.trophyWinner(IX.data, r.season, k);
  const cupWinners = IX.seasons.filter(s => s.tracking === 'game-log').map(s => ({ s, x: seasonSummary(s) })).filter(r => r.x.cup);
  return `<h1 class="sr-only">Trophy Room</h1>
  ${TR.trophyCase(trophyData())}
  <h2>Squawk 🏆 winners</h2>${table('cupw', [{ k: 's', h: 'Season', l: 1, f: r => slink(r.s.id) }, { k: 'w', h: 'Winner', l: 1, f: r => whoList(r.x.cup) }], cupWinners.reverse(), null)}
  <h2>Division 4 awards</h2>${table('aw', [{ k: 'season', h: 'Season', l: 1 }, { k: 'p', h: "President's", l: 1, f: r => hl(r.presidents) }, { k: 'k', h: 'Stanley Keg', l: 1, f: r => hl(r.stanley_keg) }, { k: 'r', h: 'Runner-up', l: 1, f: r => hl(r.runner_up) },
    { k: 'ar', h: 'Art Ross (pts)', l: 1, f: r => `${esc(tw(r, 'art_ross')?.name || '')} <span class="muted">${tw(r, 'art_ross')?.value ?? ''}</span> ${tchip(tw(r, 'art_ross')?.team, true)}` }, { k: 'rr', h: '"Rocket" Richard (goals)', l: 1, f: r => `${esc(tw(r, 'rocket')?.name || '')} <span class="muted">${tw(r, 'rocket')?.value ?? ''}</span> ${tchip(tw(r, 'rocket')?.team, true)}` }], A, null)}`;
}

function pageAbout() {
  const d = IX.data; const byKind = {}; for (const i of d.issues) (byKind[i.kind] ||= []).push(i);
  const KL = { note: 'Notes', fixed: 'Fixes applied in migration' };
  const lb = d.livebarn;
  const verRows = IX.seasons.filter(s => s.tracking === 'game-log').map(s => ({ ...s, verification: C.verification(IX, s) })).map(s => `<tr><td class="l">${slink(s.id)}</td><td>${s.verification.goals}</td><td>${s.verification.video_linked}</td><td>${s.verification.goals ? Math.round(100 * s.verification.video_linked / s.verification.goals) + '%' : '–'}</td></tr>`).join('');
  return `<h1>About the data</h1>
  <div class="grid g2"><div class="card"><h3>Where the numbers come from</h3>
  <dl class="kv"><dt>W22 – S24</dt><dd>Season totals per player, scraped by hand from the old league site (now gone). Matches both old spreadsheets.</dd>
  <dt><span class="pill ver">game log</span></dt><dd>F24 onward: every game, lineup, goal, assist and Squawk Cup selection. Where the old Squawk Sheet game logs and the Raw Data copy disagreed, the season tab was kept.</dd>
  <dt>▶ video</dt><dd>Goals with a link to their clip. Stats were tracked with LiveBarn video evidence from 9/27/24 to May 2026. The links are kept for reference.</dd>
  <dt>Points</dt><dd>2 per win, 1 per tie or OTL, in every season (the league used 3-point wins in F24).</dd>
  <dt>Squawk 🏆</dt><dd>Squawk Cup points: 4 / 2 / 1 for the 1st, 2nd and 3rd Squawk Cup selections (F24 had only one selection a game, worth 4).</dd>
  <dt>Goalie GA</dt><dd>Empty-net goals don't count against the goalie.</dd></dl>
  ${d.meta.notes?.length ? `<p class="small muted">${d.meta.notes.map(esc).join('<br>')}</p>` : ''}</div>
  <div class="card"><h3>Video coverage</h3><div class="tw"><table><thead><tr><th class="l">Season</th><th>Goals</th><th>▶ linked</th><th>%</th></tr></thead><tbody>${verRows}</tbody></table></div></div></div>
  <div class="grid g2"><div class="card"><h3>LiveBarn</h3><dl class="kv"><dt>Username</dt><dd>${esc(lb.username)}</dd><dt>Password</dt><dd>${esc(lb.password)}</dd>${Object.entries(lb.rink_codes).map(([k, v]) => `<dt>${esc(k)} code</dt><dd>${v}</dd>`).join('')}</dl></div>
</div>
  <h2>Migration log ${info('Every change made while merging the two old spreadsheets, with the cell it came from.')}</h2>
  ${Object.entries(KL).filter(([k]) => byKind[k]).map(([k, label]) => `<details class="card" ><summary><b>${label}</b> (${byKind[k].length})</summary><ul class="issues small">${byKind[k].map(i => `<li>${esc(i.msg)}${i.ref ? ` <span class="muted">— ${esc(i.ref)}</span>` : ''}</li>`).join('')}</ul></details>`).join('')}
  <p class="small"><a href="data/squawks.json" download>Download the full data file</a></p>`;
}
// ---------- team page: the WinterSquawks against one opponent ----------
const tlink = c => `<a class="tl" href="#/team/${esc(c)}">${tchip(c)}</a>`;
function pageTeam(code) {
  if (!IX.teams[code] || code === 'WSQ') return notFound();
  const games = IX.seasons.flatMap(s => (IX.gamesBySeason[s.id] || []).filter(g => g.opponent === code));
  const fg = games.filter(C.final), upcoming = games.filter(g => !C.final(g));
  const rec = gs => gs.reduce((a, g) => { a.gp++; a[{ W: 'w', L: 'l', T: 't', OTL: 'otl' }[g.result]]++; a.gf += g.gf; a.ga += g.ga; return a; }, { gp: 0, w: 0, l: 0, t: 0, otl: 0, gf: 0, ga: 0 });
  const reg = rec(fg.filter(g => !g.playoff)), po = rec(fg.filter(g => g.playoff)), all = rec(fg);
  const pct = r => r.gp ? C.fmt.n3((2 * r.w + r.t + r.otl) / (2 * r.gp)) : '–';
  const leg = IX.data.legacy.head_to_head.find(h => h.opponent === code);
  const [bg, fg2] = C.teamColor(IX.data, code);
  // players against this team
  const sk = {}, gk = {};
  for (const g of fg) {
    const as = C.gameAssists(g);
    for (const p of g.roster) {
      if (p === g.goalie) { const x = gk[p] ||= { pid: p, gp: 0, w: 0, l: 0, t: 0, otl: 0, ga: 0, so: 0 }; x.gp++; x[{ W: 'w', L: 'l', T: 't', OTL: 'otl' }[g.result]]++; const ga = C.goalieGA(g); x.ga += ga; if (ga === 0 && !C.shootoutLoss(g)) x.so++; continue; }
      if (C.isBackupGoalie(g, p)) continue;
      const x = sk[p] ||= { pid: p, gp: 0, g: 0, a: 0, stars: 0 }; x.gp++;
      x.g += g.goals.filter(y => y.scorer === p).length; x.a += as.filter(y => y === p).length; if (C.starPeople(g).includes(p)) x.stars++;
    }
  }
  Object.values(sk).forEach(x => { x.pts = x.g + x.a; });
  const big = (sign) => [...fg].filter(g => sign * (g.gf - g.ga) > 0).sort((a, b) => sign * ((b.gf - b.ga) - (a.gf - a.ga)))[0];
  const bw = big(1), bl = big(-1);
  const kv = r => `${r.w}-${r.l}-${r.t}-${r.otl}`;
  return `<p class="small"><a href="#/opponents">← Opponents</a></p>
  <section class="hero team-hero" style="background:${bg};color:${fg2}">${tlogo(code, 'tlogo xl')}<div style="flex:1"><h1 style="color:${fg2}">${esc(tname(code))}</h1>
    <div class="sub team-trophies" style="color:${fg2}">${(() => { const aw = IX.data.awards || [];
      const keg = aw.filter(a => a.stanley_keg === code).map(a => a.season), pres = aw.filter(a => a.presidents === code).map(a => a.season);
      const line = (n, e, one, many, ss) => `<div title="${esc(many)}: ${esc(ss.join(', ') || 'none')}">${n ? e.repeat(n) : '–'} <span>${n} ${n === 1 ? one : many}</span></div>`;
      return line(keg.length, '🏆', 'Stanley Keg', 'Stanley Kegs', keg) + line(pres.length, '🥇', "President's Trophy", "President's Trophies", pres); })()}</div></div></div>
    ${fg.length ? `<div style="text-align:right"><div class="big" style="color:${fg2}">${kv(all)}</div><div class="sub" style="color:${fg2}">Squawks' W-L-T-OTL (F24 →)</div></div>` : leg ? `<div style="text-align:right"><div class="big" style="color:${fg2}">${leg.regular.w}-${leg.regular.l}-${leg.regular.t}-${leg.regular.otl}</div><div class="sub" style="color:${fg2}">Squawks' all-time regular season</div></div>` : ''}</section>
  ${fg.length ? `<div class="grid g4">
    <div class="stat"><div class="k">Regular season</div><div class="v">${kv(reg)}</div><div class="s">${reg.gf}–${reg.ga} goals · ${pct(reg)} pt%</div></div>
    <div class="stat"><div class="k">Playoffs</div><div class="v">${po.gp ? kv(po) : '–'}</div><div class="s">${po.gp ? `${po.gf}–${po.ga} goals` : 'No playoff meetings logged'}</div></div>
    <div class="stat"><div class="k">Biggest win</div><div class="v">${bw ? `${bw.gf}–${bw.ga}` : '–'}</div><div class="s">${bw ? glink(bw, C.fmt.date(bw.date)) : ''}</div></div>
    <div class="stat"><div class="k">Biggest loss</div><div class="v">${bl ? `${bl.gf}–${bl.ga}` : '–'}</div><div class="s">${bl ? glink(bl, C.fmt.date(bl.date)) : ''}</div></div>
  </div>` : ''}
  ${leg ? `<h2>All-time ${info("From the old hand-kept head-to-head table, which covers seasons before game-by-game logging began. Kept as it was.")}</h2>
  <div class="grid g3"><div class="stat"><div class="k">Regular season</div><div class="v">${leg.regular.w}-${leg.regular.l}-${leg.regular.t}-${leg.regular.otl}</div><div class="s">${leg.regular.gf}–${leg.regular.ga} goals</div></div>
  <div class="stat"><div class="k">Playoffs</div><div class="v">${leg.playoffs.w == null ? '–' : `${leg.playoffs.w}-${leg.playoffs.l}-${leg.playoffs.otl}`}</div><div class="s">${leg.playoffs.gf == null ? '' : `${leg.playoffs.gf}–${leg.playoffs.ga} goals`}</div></div></div>` : ''}
  ${Object.keys(sk).length ? `<h2>Skaters vs ${esc(tname(code))} (F24 →)</h2>${table('ts-' + code, [{ k: 'name', h: 'Skater', l: 1, f: r => plink(r.pid), v: r => pname(r.pid) }, { k: 'gp', h: 'GP' }, { k: 'g', h: 'G' }, { k: 'a', h: 'A' }, { k: 'pts', h: 'PTS' }, { k: 'ppg', h: 'P/GP', f: r => C.fmt.n2(ppg(r.pts, r.gp)), v: r => ppg(r.pts, r.gp) }, { k: 'stars', h: '⭐', title: 'Times named a Squawk Cup selection' }], Object.values(sk), { k: 'pts', asc: false })}` : ''}
  ${Object.keys(gk).length ? `<h2>Goalies vs ${esc(tname(code))} (F24 →)</h2>${table('tg-' + code, [{ k: 'name', h: 'Goalie', l: 1, f: r => plink(r.pid), v: r => pname(r.pid) }, { k: 'gp', h: 'GP' }, { k: 'w', h: 'W' }, { k: 'l', h: 'L' }, { k: 't', h: 'T' }, { k: 'otl', h: 'OTL' }, { k: 'ga', h: 'GA' }, { k: 'gaa', h: 'GAA', f: r => C.fmt.n2(r.ga / r.gp), v: r => r.ga / r.gp }, { k: 'so', h: 'SO' }], Object.values(gk), { k: 'gp', asc: false })}` : ''}
  ${games.length ? `<h2>Games</h2>${table('tm-' + code, [{ k: 'date', h: 'Date', l: 1, f: g => glink(g, C.fmt.date(g.date) || '–'), v: g => g.date }, { k: 'season', h: 'Season', l: 1, f: g => slink(g.season) }, { k: 'type', h: '', l: 1, f: g => g.playoff ? `<span class="pill champ">${g.championship ? 'Final' : 'Playoff'}</span>` : '', nosort: 1 }, { k: 'res', h: 'Result', f: g => resPill(g), nosort: 1 }, { k: 'score', h: 'Score', f: g => glink(g, score(g)), nosort: 1 }, { k: 'st', h: '⭐ 1st star', l: 1, f: g => g.stars[0] ? plink(g.stars[0]) : '', nosort: 1 }], games, { k: 'date', asc: false })}` : '<p class="muted">No logged games against this team. Game-by-game logs start in Fall 2024.</p>'}`;
}
const notFound = () => `<h1>Not found</h1><p><a href="#/">Home</a></p>`;

// ---------- router ----------
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [page, arg, extra] = h.split('/'); let focusEl = null;
  const map = { '': pageHome, seasons: pageSeasons, season: pageSeason, game: pageGame, players: pagePlayers, player: pagePlayer, team: pageTeam, records: pageRecords, opponents: pageOpponents, trophies: pageTrophies, about: pageAbout };
  const fn = map[page] || notFound;
  try { $app.innerHTML = fn(decodeURIComponent(arg || '')); if (page === 'player' && P(arg)) loadPlayerPhoto(P(arg));
    if (page === 'game' && /^v\d+$/.test(extra || '')) { const li = document.getElementById('goal-' + extra.slice(1)); const b = li?.querySelector('.vidbtn'); if (b) { openVideo(b); focusEl = li; } } }
  catch (err) { console.error(err); $app.innerHTML = `<h1>Something broke</h1><pre>${esc(err.stack)}</pre>`; }
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#/' + (page === 'season' ? 'seasons' : page === 'player' ? 'players' : page === 'team' ? 'opponents' : page)));
  if (focusEl) focusEl.scrollIntoView({ block: 'center' }); else if (!h.includes('#')) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { if (IX) route(); });

fetch('data/squawks.json', { cache: 'no-cache' }).then(r => r.json()).then(async data => {
  await GATE.unlock(data, $app);
  IX = C.index(data);
  document.getElementById('foot-meta').textContent = `${data.games.filter(C.final).length} logged games · ${data.players.length} players · data updated ${data.meta.updated || data.meta.migrated}`;
  route();
}).catch(err => { document.body.classList.remove('locked'); $app.innerHTML = `<h1>Couldn't load data</h1><p>${esc(err)}</p><p class="muted">If you opened this file straight from disk, serve the folder instead (see README).</p>`; });

// Hovering an abbreviated column header shows its full name after a second (see .has-tip in style.css).
function headerTips(root) {
  for (const th of root.querySelectorAll ? root.querySelectorAll('th:not([data-tip])') : []) {
    const tip = th.getAttribute('title') || C.HEADER_TIPS[th.textContent.trim()];
    th.removeAttribute('title'); if (!tip) continue;
    th.dataset.tip = tip; th.classList.add('has-tip');
  }
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) headerTips(n.tagName === 'TH' ? n.parentNode : n); })
  .observe(document.body, { childList: true, subtree: true });
