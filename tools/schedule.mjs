// Fetches each season's schedule and results from the league site (SportsEngine / sportngin).
// Run: node tools/schedule.mjs [--out schedule-out] [--season F26]
// Used by .github/workflows/league-schedule.yml, which saves the files to the league-schedule branch.
// The stats entry page reads them from there and merges them in when you click "Sync schedule".
// It only reads seasons that have a "League schedule link" (schedule_url) set on the Season & roster tab.
// No dependencies (Node 20+ for fetch).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('--out', 'schedule-out'), only = arg('--season', null);
const data = JSON.parse(readFileSync(new URL('../data/squawks.json', import.meta.url), 'utf8'));
const norm = s => String(s || '').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9]/g, '');
const byName = Object.fromEntries(Object.entries(data.teams).map(([code, name]) => [norm(name), code]));
const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (WinterSquawks schedule sync; github.com/The5thMonkey/Squawksheet)' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) { if (attempt >= 3) throw new Error(`${url}: ${e.message}`); await sleep(2000 * attempt); }
  }
}
const to24 = t => { const m = t && t.match(/(\d{1,2}):(\d{2})\s*([AP]M)/i); if (!m) return null; let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12; return `${String(h).padStart(2, '0')}:${m[2]}`; };

// One day's page: rows look like <tr id="game_list_row_NNN" class="odd completed ..."> visitor, V score, home, H score, location, status
export function parseDay(html, date) {
  const games = [];
  for (const chunk of html.split('<tr id="game_list_row_').slice(1)) {
    const row = chunk.slice(0, chunk.indexOf('</tr>'));
    const id = row.match(/^(\d+)/)?.[1];
    const cells = row.split(/<td[\s>]/).slice(1);
    if (!id || cells.length < 6) continue;
    const team = c => decode((c.match(/class="teamName"[^>]*>([^<]+)</) || c.match(/class="scheduleListTeam">\s*([^<]+)</) || [])[1] || '');
    const score = c => { const v = decode((c.match(/<div[^>]*>([^<]*)<\/div>/) || [])[1] || ''); return /^\d+$/.test(v) ? +v : null; };
    const away_name = team(cells[0]), home_name = team(cells[2]);
    const alt = (cells[5].match(/alt="([^"]+)"/) || [])[1] || '';
    const final = /final/i.test(alt);
    games.push({
      id, date, time: to24((cells[5].match(/<span>([^<]+)<\/span>/) || [])[1]),
      away: byName[norm(away_name)] || null, home: byName[norm(home_name)] || null, away_name, home_name,
      status: final ? 'final' : 'scheduled', decided: /\/OT/i.test(alt) ? 'OT' : /\/SO/i.test(alt) ? 'SO' : null,
      away_score: final ? score(cells[1]) : null, home_score: final ? score(cells[3]) : null, home_shots: null, away_shots: null, status_text: alt || null,
    });
  }
  return games;
}

// ---------- shots on goal, from each finished game's page ----------
// The game page (/game/show/<id>) has a box-score table headed SHOTS | 1 | 2 | 3 | OT1 | T with one row per team.
const strip = h => decode(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
export function parseShots(html) {
  for (const t of html.match(/<table[\s\S]*?<\/table>/gi) || []) {
    const rows = (t.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(m => strip(m[1])));
    let hi = rows.findIndex(r => /^shots$/i.test(r[0] || ''));
    if (hi < 0 && /<caption[^>]*>\s*shots\s*<\/caption>/i.test(t)) hi = rows.findIndex(r => r.some(c => /^(t|tot|total)$/i.test(c)));
    if (hi < 0) continue;
    const ti = rows[hi].findIndex((c, i) => i > 0 && /^(t|tot|total)$/i.test(c));
    const out = rows.slice(hi + 1).filter(r => r[0] && /^\d+$/.test(r[ti >= 0 ? ti : r.length - 1] || '')).map(r => ({ name: r[0], shots: +r[ti >= 0 ? ti : r.length - 1] }));
    if (out.length === 2) return out;
  }
  // fallback: plain text "SHOTS 1 2 3 OT1 T TeamA 9 15 10 0 34 TeamB 10 7 10 0 27"
  const txt = strip(html), m = txt.match(/\bSHOTS((?:\s+(?:\d|OT\d?|SO))+)\s+T\b\s+(.+?)((?:\s+\d+)+)\s+(.+?)((?:\s+\d+)+)(?=\s|$)/i);
  if (m) {
    const n = m[1].trim().split(/\s+/).length + 1, a = m[3].trim().split(/\s+/), b = m[5].trim().split(/\s+/);
    if (a.length >= n && b.length >= n) return [{ name: m[2].trim(), shots: +a[n - 1] }, { name: m[4].trim(), shots: +b[n - 1] }];
  }
  return null;
}
async function previous(sid) {
  const repo = process.env.GITHUB_REPOSITORY; if (!repo) return {};
  try { const r = await fetch(`https://raw.githubusercontent.com/${repo}/league-schedule/${sid}.json`); if (!r.ok) return {};
    return Object.fromEntries(((await r.json()).games || []).filter(g => g.home_shots != null && g.away_shots != null).map(g => [g.id, g])); } catch { return {}; }
}
async function addShots(origin, sub, games, sid) {
  const prev = await previous(sid); let fetched = 0, found = 0, failed = 0;
  for (const g of games) {
    if (g.status !== 'final') continue;
    const p = prev[g.id];
    if (p && p.home_score === g.home_score && p.away_score === g.away_score) { g.home_shots = p.home_shots; g.away_shots = p.away_shots; found++; continue; }
    try {
      const sh = parseShots(await get(`${origin}/game/show/${g.id}${sub ? `?subseason=${sub}` : ''}`)); fetched++;
      await sleep(400);
      if (!sh) continue;
      const h = sh.find(x => norm(x.name) === norm(g.home_name)), a = sh.find(x => norm(x.name) === norm(g.away_name));
      if (h && a && h !== a) { g.home_shots = h.shots; g.away_shots = a.shots; found++; }
    } catch (e) { failed++; console.error(`  shots for game ${g.id}: ${e.message}`); }
  }
  console.log(`${sid}: shots for ${found} of ${games.filter(g => g.status === 'final').length} finished games (${fetched} game pages read${failed ? `, ${failed} failed` : ''})`);
}

async function season(s) {
  const u = new URL(s.schedule_url);
  const div = u.pathname.match(/division_instance\/(\d+)/)?.[1], sub = u.searchParams.get('subseason');
  if (!div) throw new Error(`${s.id}: can't find division_instance in ${s.schedule_url}`);
  const base = `${u.origin}/schedule/day/division_instance/${div}`, q = sub ? `?subseason=${sub}` : '';
  const first = await get(base + q);
  const dates = [...new Set([...first.matchAll(new RegExp(`/schedule/day/division_instance/${div}/(\\d{4})/(\\d{1,2})/(\\d{1,2})`, 'g'))]
    .map(m => `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`))].sort();
  if (!dates.length) throw new Error(`${s.id}: no game days found on ${base + q}`);
  const games = [];
  for (const d of dates) {
    const [y, m, dd] = d.split('-').map(Number);
    games.push(...parseDay(await get(`${base}/${y}/${m}/${dd}${q}`), d));
    await sleep(400);   // be polite to the league site
  }
  games.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  await addShots(u.origin, sub, games, s.id);
  const unknown = [...new Set(games.flatMap(g => [!g.away && g.away_name, !g.home && g.home_name]).filter(Boolean))];
  console.log(`${s.id}: ${dates.length} days, ${games.length} games, ${games.filter(g => g.status === 'final').length} with results${unknown.length ? `; unknown teams: ${unknown.join(', ')}` : ''}`);
  return { season: s.id, url: s.schedule_url, fetched_at: new Date().toISOString(), days: dates, games, unknown_teams: unknown };
}

// A team's roster page (e.g. https://wicadulthockey.sportngin.com/roster/show/9700370?subseason=966525), for the Stanley
// Keg engraving: awards with a "Keg roster link" (keg_roster_url) get keg-<season>.json, which the stats entry page reads
// when you click "Fill from link". Rows are read loosely: a player link (/roster_players/… or /roster/…) is the name, a
// cell holding only digits is the number, and a row mentioning "Captain" or "(C)" marks the captain.
export function parseRoster(html) {
  const players = [], seen = new Set();
  for (const row of html.split(/<tr[\s>]/i).slice(1)) {
    const tr = row.slice(0, row.search(/<\/tr>/i) + 1 || undefined);
    const link = tr.match(/<a[^>]+href="[^"]*\/(?:roster_players|roster\/show|player)[^"]*"[^>]*>\s*([^<]{2,})<\/a>/i)
      || tr.match(/class="[^"]*\bname\b[^"]*"[^>]*>\s*(?:<[^>]+>\s*)*([^<]{2,})</i);
    if (!link) continue;
    const raw = decode(link[1]).replace(/\s+/g, ' '), name = raw.replace(/\s*-?\s*\((?:C|A|G)\)\s*$/i, '').trim();   // "Morgan Stauffer - (C)"
    if (!/[a-z]/i.test(name) || /^(name|player|roster)$/i.test(name) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => decode(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim());
    const number = cells.find(c => /^#?\d{1,3}$/.test(c))?.replace('#', '') ?? null;
    const text = cells.join(' ');
    players.push({ name, number, captain: /\bcaptain\b|\(c\)/i.test(text + ' ' + raw), pos: cells.find(c => /^(F|D|G|C|LW|RW|W|Forward|Defense|Defence|Goalie|Goaltender)$/i.test(c)) || null });
  }
  return players;
}
async function kegRoster(a) {
  const html = await get(a.keg_roster_url);
  const players = parseRoster(html);
  const team = decode((html.match(/<h2[^>]*>\s*(?:<a[^>]*>)?\s*([^<]+)/i) || [])[1] || '') || null;
  console.log(`${a.season} Keg roster: ${players.length} players from ${a.keg_roster_url}`);
  if (!players.length) throw new Error(`${a.season}: no players found on ${a.keg_roster_url}`);
  return { season: a.season, url: a.keg_roster_url, fetched_at: new Date().toISOString(), team, players };
}

// ---------- player stats, for the season's top 5 in points and goals ----------
// Seasons with player stats links (stats_urls: { regular, playoffs }) get stats-<season>.json: every skater's GP, G, A and
// PTS from each link. The stats entry page adds the two together when you click "Fill from links".
// Columns are found by their headings, so their order doesn't matter. Tables without goals and points (goalies) are skipped.
export function parseStats(html) {
  const players = [], headings = [], skipped = [];
  for (const t of html.match(/<table[\s\S]*?<\/table>/gi) || []) {
    const rows = (t.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => [...r.matchAll(/<t[hd]([^>]*)>([\s\S]*?)<\/t[hd]>/gi)].map(m => ({ text: strip(m[2]), html: m[2] })));
    const at = (r, re) => r.findIndex(c => re.test(c.text));
    const hi = rows.findIndex(r => at(r, /^(player|name|player name)$/i) >= 0);
    if (hi < 0) continue;
    const h = rows[hi]; headings.push(h.map(c => c.text).join(' | '));
    const N = at(h, /^(player|name|player name)$/i), T = at(h, /^(team|tm)$/i), G = at(h, /^(g|goals)$/i), A = at(h, /^(a|assists)$/i), P = at(h, /^(p|pts|points)$/i), GP = at(h, /^(gp|games|games played)$/i);
    if (G < 0 || P < 0) continue;
    const num = c => /^\d+$/.test(c?.text || '') ? +c.text : null;
    for (const r of rows.slice(hi + 1)) {
      if (r.length !== h.length || num(r[G]) == null || num(r[P]) == null) { skipped.push(r.map(c => c.text).join(' | ').slice(0, 160)); continue; }
      let name = r[N].text.replace(/^#?\d+\s+/, '').replace(/\s*-?\s*\((?:C|A|G)\)\s*$/i, '').trim();
      if (/^[^,]+,\s*[^,]+$/.test(name)) name = name.split(',').map(x => x.trim()).reverse().join(' ');   // "Berry, Nick"
      if (!/[a-z]/i.test(name) || /^totals?$/i.test(name)) continue;
      const team_name = T >= 0 ? (r[T].html.match(/title="([^"]+)"/i)?.[1] || r[T].text) : '';
      players.push({ id: r[N].html.match(/roster_players\/(\d+)/)?.[1] || null, name, team: byName[norm(team_name)] || byName[norm(r[T]?.text)] || null, team_name: decode(team_name), gp: num(r[GP]), g: num(r[G]), a: num(r[A]), pts: num(r[P]) });
    }
  }
  return { players, headings, skipped };
}
// Links to the other pages of the same table (?page=2 …)
export function statsPages(html, url) {
  const here = new URL(url), pages = new Map();
  for (const m of html.matchAll(/href="([^"]*[?&](?:amp;)?page=\d+[^"]*)"/gi)) {
    let u; try { u = new URL(decode(m[1]), here); } catch { continue; }
    if (u.host === here.host && u.pathname === here.pathname) pages.set(+u.searchParams.get('page'), u.href);
  }
  return pages;
}
async function statsFrom(url) {
  if (new URL(url).host !== 'wicadulthockey.sportngin.com') throw new Error(`not a league site link: ${url}`);
  const first = await get(url), pages = statsPages(first, url), seen = new Map(), headings = new Set(), skipped = new Set();
  const take = html => { const r = parseStats(html); r.headings.forEach(x => headings.add(x)); r.skipped.forEach(x => skipped.add(x)); for (const p of r.players) seen.set(p.id || norm(p.name) + '|' + norm(p.team_name), p); return html; };
  take(first);
  // a long table only links to nearby pages, so keep adding pages as they turn up
  const done = new Set([+(new URL(url).searchParams.get('page') || 1)]);
  for (let n; (n = [...pages.keys()].sort((a, b) => a - b).find(k => !done.has(k))) != null && done.size < 40;) {
    done.add(n); await sleep(400); const html = take(await get(pages.get(n)));
    for (const [k, v] of statsPages(html, url)) if (!pages.has(k)) pages.set(k, v);
  }
  // the page shows 30 players at a time; if it gave no links to more pages, ask for them until nobody new turns up
  for (let n = 2; done.size === n - 1 && n <= 40; n++) {
    const u = new URL(url), had = seen.size, q = u.searchParams; q.set('page', n);
    for (const [k, v] of [['order_by', 'hkspts'], ['order_dir', 'DESC'], ['stat_tab', 'ice_hockey_skater']]) if (!q.has(k)) q.set(k, v);   // without these the site ignores the page await sleep(400);
    try { take(await get(u.href)); } catch (e) { console.log(`  page ${n}: ${e.message}`); break; }
    if (seen.size === had) break; done.add(n);
  }
  console.log(`  ${seen.size} players; skipped rows: ${[...skipped].join(' // ') || 'none'}; same name twice: ${[...seen.values()].map(p => p.name).filter((x, i, a) => a.indexOf(x) !== i).join(', ') || 'none'}`);
  if (!seen.size) throw new Error(`no player stats found on ${url} (table headings: ${[...headings].join(' // ') || 'none'})`);
  return { url, pages: done.size, headings: [...headings], skipped: [...skipped], players: [...seen.values()] };
}
async function seasonStats(s) {
  const r = { season: s.id, fetched_at: new Date().toISOString(), regular: null, playoffs: null };
  for (const k of ['regular', 'playoffs']) {
    const url = s.stats_urls?.[k]; if (!url) continue;
    try { r[k] = await statsFrom(url); console.log(`${s.id} ${k} stats: ${r[k].players.length} players, ${r[k].pages} page(s); ${r[k].headings.join(' // ')}`); }
    catch (e) { r[k] = { url, error: e.message, players: [] }; console.error('✕', `${s.id} ${k} stats:`, e.message); r.failed = true; }
  }
  return r;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = data.seasons.filter(s => s.schedule_url && (!only || s.id === only));
  const statSeasons = data.seasons.filter(s => (s.stats_urls?.regular || s.stats_urls?.playoffs) && (!only || s.id === only));
  if (!list.length && !statSeasons.length && !(data.awards || []).some(a => a.keg_roster_url)) { console.log('No seasons have a league schedule link.'); process.exit(0); }
  mkdirSync(out, { recursive: true });
  let failed = 0;
  for (const s of list) {
    try { const r = await season(s); writeFileSync(`${out}/${s.id}.json`, JSON.stringify(r, null, 1) + '\n'); }
    catch (e) { console.error('✕', e.message); failed++; }
  }
  for (const a of (data.awards || []).filter(a => a.keg_roster_url)) {
    try { writeFileSync(`${out}/keg-${a.season}.json`, JSON.stringify(await kegRoster(a), null, 1) + '\n'); }
    catch (e) { console.error('✕', e.message); failed++; }
  }
  for (const s of statSeasons) {
    const { failed: bad, ...r } = await seasonStats(s); if (bad) failed++;
    writeFileSync(`${out}/stats-${s.id}.json`, JSON.stringify(r, null, 1) + '\n');
  }
  writeFileSync(`${out}/README.md`, 'Fetched automatically from the league site by tools/schedule.mjs. Do not edit; it is replaced on every run.\n');
  process.exit(failed ? 1 : 0);
}
