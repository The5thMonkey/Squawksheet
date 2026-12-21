// Player spotlight: shown on the home page while there's no next game. One player a day (changes at midnight Pacific),
// each with a stat they lead (owner): nobody has a better value; players tied for the lead all count, as co-leaders.
// Stats are cut by filters (term, calendar year, playoffs, home/away, opponent, wins/losses...) to find something more
// players lead in. No era filters (before / since the game log) and no single-season filters, except the best single
// season compared with every player season (Feed the Beast) (owner). Combinations already shown elsewhere on the site (season, career and vs-team tables) are
// left out. Everything here is worked out in the browser from data/squawks.json; nothing is stored.

const ORD = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const n2 = v => v == null ? '–' : (Math.round(v * 100) / 100).toFixed(2);
const pct = v => v == null ? '–' : (v * 100).toFixed(1) + '%';
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Metrics. kind decides how interesting a pick is (lower = preferred); fmt renders a value; asc = lower is better.
const M = {
  // skater counts and rates (game log)
  g:     { name: 'Goals', nick: 'Shooter McGavin', fmt: v => plural(v, 'goal') },
  a:     { name: 'Assists', nick: 'Good Apple', fmt: v => plural(v, 'assist') },
  pts:   { name: 'Points', nick: 'High Score', fmt: v => plural(v, 'point') },
  a1:    { name: 'Primary assists', nick: 'Malus Sieversii', fmt: v => plural(v, 'primary assist'), kind: 0.2 },
  gwg:   { name: 'Game-winning goals', nick: 'Closer', fmt: v => plural(v, 'game-winner'), kind: -0.3 },
  a2:    { name: 'Secondary assists', nick: 'Fluffer', fmt: v => plural(v, 'secondary assist'), kind: 0.2 },
  unast: { name: 'Unassisted goals', nick: 'Solo Act', fmt: v => plural(v, 'unassisted goal'), kind: -0.2 },
  mpg:   { name: 'Multi-point games', nick: 'Double Take', fmt: v => plural(v, 'multi-point game'), kind: -0.2 },
  mgg:   { name: 'Multi-goal games', nick: 'Double Barreled Shotgun', fmt: v => plural(v, 'multi-goal game'), kind: -0.2 },
  hat:   { name: 'Hat tricks', nick: 'Keeper of Hats', fmt: v => plural(v, 'hat trick'), kind: -0.4 },
  stars: { name: 'Squawk Cup selections', nick: 'Star Power', fmt: v => plural(v, 'Squawk Cup selection'), kind: 0.1 },
  first: { name: 'First stars', nick: 'Top Billing', fmt: v => plural(v, 'first star'), kind: -0.1 },
  pim:   { name: 'Penalty minutes', nick: 'JailSquawk', fmt: v => `${v} PIM`, kind: 0.2 },
  gp:    { name: 'Games played', nick: 'Lingerer', fmt: v => plural(v, 'game'), kind: 0.8 },
  gpg:   { name: 'Goals per game', nick: 'Gravedigger', fmt: v => `${n2(v)} goals per game`, rate: 1 },
  ppg:   { name: 'Points per game', nick: 'Pointy McPoint Face', fmt: v => `${n2(v)} points per game`, rate: 1 },
  ag:    { name: 'Assists per goal', nick: 'Johnny Appleseed', fmt: v => `${n2(v)} assists per goal`, rate: 1, kind: -0.2 },
  win:   { name: 'Win % in the lineup', nick: 'Good Luck Charm', fmt: v => `${pct(v)} wins`, rate: 1, kind: 0.3 },
  // goalies (game log)
  gw:    { name: 'Goalie wins', nick: 'Lucky Underwear', fmt: v => plural(v, 'win') },
  gso:   { name: 'Shutouts', nick: 'Master of None', fmt: v => plural(v, 'shutout'), kind: -0.2 },
  sv:    { name: 'Saves', nick: 'Busy Night Shift', fmt: v => plural(v, 'save') },
  low:   { name: 'Games allowing one goal or fewer', nick: 'Quarantine', fmt: v => plural(v, 'game'), kind: -0.1 },
  gaa:   { name: 'Goals against average', nick: 'Kryptonite', fmt: v => `${n2(v)} GAA`, rate: 1, asc: 1 },
  svp:   { name: 'Save percentage', nick: 'Bank Vault', fmt: v => `${(v).toFixed(3).replace(/^0/, '')} save %`, rate: 1 },
  // streaks and single games (every logged game)
  iron:  { name: 'Consecutive games played', nick: 'Iron Man', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  sg:    { name: 'Consecutive games with a goal', nick: 'Streaker in the Quad', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  sp:    { name: 'Consecutive games with a point', nick: '2026 Connor McDavid', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  sa:    { name: 'Consecutive games with an assist', nick: 'Goose', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  sstar: { name: 'Consecutive games as a Squawk Cup selection', nick: 'Star Boy', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  wall:  { name: 'Consecutive games allowing 2 goals or fewer', nick: 'Brick Wall', fmt: v => plural(v, 'straight game'), kind: -0.5 },
  bgp:   { name: 'Points per game in big games, above career average', nick: 'Big Game Hunter', fmt: v => `${v >= 0 ? '+' : ''}${n2(v)} points per game`, rate: 1, signed: 1, kind: -0.5 },
  bot:   { name: 'Points per game against the bottom 2, above career average', nick: 'Bottom Feeder Merchant', fmt: v => `${v >= 0 ? '+' : ''}${n2(v)} points per game`, rate: 1, kind: -0.5 },
  ben:   { name: 'Points per game against the bottom 2, below career average', nick: 'Benevolent God', fmt: v => `${n2(v)} points per game`, rate: 1, asc: 1, kind: -0.5 },
  gws:   { name: 'Consecutive goalie wins', nick: 'Man on Fire', fmt: v => plural(v, 'straight win'), kind: -0.5 },
  bpts:  { name: 'Most points in one game', nick: 'Slovakian Wirehaired Pointer', fmt: v => plural(v, 'point'), kind: -0.3 },
  bg:    { name: 'Most goals in one game', nick: 'Goal-y', fmt: v => plural(v, 'goal'), kind: -0.3 },
  ba:    { name: 'Most assists in one game', nick: 'Hot Dog Street Vendor', fmt: v => plural(v, 'assist'), kind: -0.3 },
  bsv:   { name: 'Most saves in one game', nick: 'Head Stander', fmt: v => plural(v, 'save'), kind: -0.3 },
  duo:   { name: 'Goals set up by each other', nick: 'Dynamic Duo', fmt: v => plural(v, 'goal'), kind: -0.6, pair: 1 },
  // season totals (every season, including before the game log)
  tg:    { name: 'Goals', nick: 'Shooter McGavin', fmt: v => plural(v, 'goal') },
  ta:    { name: 'Assists', nick: 'Good Apple', fmt: v => plural(v, 'assist') },
  tpts:  { name: 'Points', nick: 'High Score', fmt: v => plural(v, 'point') },
  tgpg:  { name: 'Goals per game', nick: 'Gravedigger', fmt: v => `${n2(v)} goals per game`, rate: 1 },
  tppg:  { name: 'Points per game', nick: 'Pointy McPoint Face', fmt: v => `${n2(v)} points per game`, rate: 1 },
  tgpa:  { name: 'Goals per assist', nick: 'Pure Finisher', fmt: v => `${n2(v)} goals per assist`, rate: 1, kind: -0.2 },
  tag:   { name: 'Assists per goal', nick: 'Johnny Appleseed', fmt: v => `${n2(v)} assists per goal`, rate: 1, kind: -0.2 },
  dpts:  { name: 'Points as a defenseman', nick: 'Leading Actor in a Supporting Role', fmt: v => plural(v, 'point'), kind: -0.4 },
  pace:  { name: 'Best single-season goals per game', nick: 'Sniper', fmt: v => `${n2(v)} goals per game`, rate: 1, kind: -0.2 },
  glue:  { name: 'Squawk Cup points per season', nick: 'Glue Guy', fmt: v => `${n2(v)} Cup points per season`, rate: 1, kind: -0.3 },
  tgw:   { name: 'Goalie wins', nick: 'Lucky Underwear', fmt: v => plural(v, 'win') },
};

// Stats the old season sheets also have (GP, goals, assists): over all games or a term they come from every season's totals,
// so the game-log versions (which would only cover Fall 2024 on) are left out there.
const EVERY_SEASON = ['g', 'a', 'pts', 'gp', 'gpg', 'ppg', 'ag'];
// Combinations the site already shows somewhere (season and career tables, team pages), so never spotlighted.
const SHOWN = { all: ['gp', 'g', 'a', 'pts', 'ppg', 'gpg', 'pim', 'gw', 'gso', 'gaa', 'svp'], season: ['gp', 'g', 'a', 'pts', 'ppg', 'gpg', 'pim', 'gw', 'gso', 'gaa', 'svp'], opp: ['gp', 'g', 'a', 'pts', 'ppg', 'stars'] };

// Home/away for every logged game: the game's own field, else the league site's row for the same game (league rows have no
// dates, so they're paired by opponent and playoff flag in order, and only when the counts agree).
function homeAwayMap(ix, games) {
  const out = {};
  const bySeason = {};
  for (const g of games) (bySeason[g.season] ||= []).push(g);
  for (const [sid, gs] of Object.entries(bySeason)) {
    const rows = {}; for (const x of ix.data.league_games || []) if (x.season === sid && (x.home === 'WSQ' || x.away === 'WSQ') && x.home_score != null) (rows[`${x.home === 'WSQ' ? x.away : x.home}|${!!x.playoff}`] ||= []).push(x);
    const mine = {}; for (const g of gs) (mine[`${g.opponent}|${!!g.playoff}`] ||= []).push(g);
    for (const [k, list] of Object.entries(mine)) { const L = rows[k]; if (L && L.length === list.length) list.forEach((g, i) => { out[g.id] = L[i].home === 'WSQ' ? 'home' : 'away'; }); }
  }
  for (const g of games) if (g.home_away) out[g.id] = g.home_away;
  return out;
}

export function boards(ix, C) {
  const tname = c => ix.data.teams[c] || c;
  const seasons = ix.seasons;
  const games = seasons.flatMap(s => ix.gamesBySeason[s.id] || []).filter(C.final);
  const ha = homeAwayMap(ix, games);
  const skatersOf = g => g.roster.filter(p => p !== g.goalie && !C.isBackupGoalie(g, p));
  const sOf = id => ix.seasonById[id];
  // per-game facts
  const facts = games.map(g => {
    const sk = skatersOf(g), goals = {}, ast = {}, a1 = {}, a2 = {}, un = {};
    // a goal's assists are known when the game has no assists left untied to a goal, or the goal was paired from its video
    const allTied = !(g.assists_unpaired || []).length;
    for (const x of g.goals) { goals[x.scorer] = (goals[x.scorer] || 0) + 1; if (x.a1) ast[x.a1] = (ast[x.a1] || 0) + 1; if (x.a2) ast[x.a2] = (ast[x.a2] || 0) + 1;
      if (allTied || x.assists_from) { if (x.a1) a1[x.a1] = (a1[x.a1] || 0) + 1; else un[x.scorer] = (un[x.scorer] || 0) + 1; if (x.a2) a2[x.a2] = (a2[x.a2] || 0) + 1; } }
    for (const p of g.assists_unpaired || []) ast[p] = (ast[p] || 0) + 1;
    // game-winner: the Squawks goal that put them one past the other team's final total (not in shootout games, and only
    // when every goal is logged)
    const gwg = g.result === 'W' && g.ot !== 'SO' && g.goals.length === g.gf ? g.goals[g.ga]?.scorer : null;
    const pim = {}; for (const p of g.penalties || []) pim[p.player] = (pim[p.player] || 0) + (p.pim || 0);
    const gaG = C.goalieGA(g);
    return { g, sk, goals, ast, a1, a2, un, gwg, pim, gaG, saves: g.shots_against != null ? g.shots_against - gaG : null };
  });
  // ---- breakdowns ("Click to Dig In"): each row gets det(), which lists what went into its number ----
  // A breakdown is { head: [...], rows: [[cell...]], foot?: [...], notes?: [...] }. Cells are plain values or
  // { g: gameId } (date, linked), { t: teamCode }, { r: gameId } (result and score), { s: seasonId }.
  const CELL = {
    G: (x, p) => x.goals[p] || 0, A: (x, p) => x.ast[p] || 0, PTS: (x, p) => (x.goals[p] || 0) + (x.ast[p] || 0),
    PIM: (x, p) => x.pim[p] || 0, 'Squawk Cup': (x, p) => ['1st', '2nd', '3rd'][C.starRank(x.g, p)] || '',
    GA: x => x.gaG, SA: x => x.g.shots_against ?? '–', Saves: x => x.saves ?? '–',
    Pos: (x, p) => x.g.goalie === p ? 'Goalie' : 'Skater',
  };
  CELL.A1 = (x, p) => x.a1[p] || 0; CELL.A2 = (x, p) => x.a2[p] || 0; CELL.Unassisted = (x, p) => x.un[p] || 0;
  const SUM = new Set(['G', 'A', 'PTS', 'PIM', 'GA', 'SA', 'Saves', 'A1', 'A2', 'Unassisted']);
  // show: which games get a line (owner: for stats over a career or a long filter, only games where the player recorded
  // something for the stat). The total line always covers every game in the list.
  const gameTable = (list, p, cols, show = null) => {
    const line = x => [{ g: x.g.id }, { t: x.g.opponent }, { r: x.g.id }, ...cols.map(c => CELL[c](x, p))];
    const all = list.map(line), rows = show ? list.filter(x => show(x, p)).map(line) : all;
    const foot = [{ count: plural(list.length, 'game'), sub: rows.length < all.length ? 'Only games with relevant stats shown' : '' }, '', '',
      ...cols.map((c, i) => SUM.has(c) ? all.reduce((t, r) => t + (typeof r[3 + i] === 'number' ? r[3 + i] : 0), 0) : ['Squawk Cup', 'W', 'GWG', '1st star'].includes(c) ? all.filter(r => r[3 + i]).length : '')];
    return { head: ['Date', 'Opponent', 'Result', ...cols], rows, foot };
  };
  // which games a count/rate is made of, and the columns to show
  // [games in the total, columns, games that get a line]. Owner: the total covers every game the player played in the
  // filter; only games where they recorded something for the stat are listed.
  const ALLG = () => true;
  const SKD = {
    g: [ALLG, ['G'], (x, p) => (x.goals[p] || 0) > 0], a: [ALLG, ['A'], (x, p) => (x.ast[p] || 0) > 0], pts: [ALLG, ['G', 'A', 'PTS'], (x, p) => CELL.PTS(x, p) > 0],
    gwg: [ALLG, ['GWG', 'G'], (x, p) => x.gwg === p], mpg: [ALLG, ['G', 'A', 'PTS'], (x, p) => CELL.PTS(x, p) >= 2], mgg: [ALLG, ['G'], (x, p) => (x.goals[p] || 0) >= 2],
    hat: [ALLG, ['G'], (x, p) => (x.goals[p] || 0) >= 3], stars: [ALLG, ['Squawk Cup'], (x, p) => C.starPeople(x.g).includes(p)], first: [ALLG, ['1st star'], (x, p) => C.starRank(x.g, p) === 0],
    pim: [ALLG, ['PIM'], (x, p) => (x.pim[p] || 0) > 0], gp: [ALLG, ['G', 'A', 'PTS']],
    // rates: every game counts toward the number, but only games where the player recorded something get a line
    gpg: [() => true, ['G'], (x, p) => (x.goals[p] || 0) > 0], ppg: [() => true, ['G', 'A', 'PTS'], (x, p) => CELL.PTS(x, p) > 0],
    a1: [ALLG, ['A1'], (x, p) => (x.a1[p] || 0) > 0], a2: [ALLG, ['A2'], (x, p) => (x.a2[p] || 0) > 0], unast: [ALLG, ['Unassisted'], (x, p) => (x.un[p] || 0) > 0],
    win: [() => true, ['W'], x => x.g.result === 'W'], ag: [() => true, ['G', 'A'], (x, p) => CELL.PTS(x, p) > 0],
  };
  CELL.W = x => x.g.result === 'W' ? 'W' : '';
  CELL.GWG = (x, p) => x.gwg === p ? 'GWG' : '';
  CELL['1st star'] = (x, p) => C.starRank(x.g, p) === 0 ? '1st' : '';
  const GLD = { gw: [ALLG, x => x.g.result === 'W'], gso: [ALLG, x => x.gaG === 0 && !C.shootoutLoss(x.g)], sv: [ALLG, x => x.saves > 0], low: [ALLG, x => x.gaG <= 1],
    gaa: [() => true, x => x.gaG > 0], svp: [x => x.saves != null, x => x.saves > 0] };
  // filters over logged games
  // Stats that only exist in the game log (Fall 2024 on) are compared over every logged game: that's all the data there is,
  // so the cards don't say "since Fall 2024" (owner).
  const F = [{ id: 'all', label: 'All games', w: 0, test: () => true }];
  for (const t of ['Winter', 'Summer', 'Fall']) F.push({ id: 'term', label: `${t} seasons`, w: 0.35, test: g => sOf(g.season)?.term === t });
  F.push({ id: 'po', label: 'Playoffs', w: 0.3, test: g => g.playoff }, { id: 'reg', label: 'Regular season', w: 0.3, test: g => !g.playoff },
    { id: 'champ', label: 'Championship games', w: 0.3, test: g => g.championship },
    { id: 'home', label: 'Home games', w: 0.5, test: g => ha[g.id] === 'home' }, { id: 'away', label: 'Away games', w: 0.5, test: g => ha[g.id] === 'away' },
    { id: 'wins', label: 'In wins', w: 0.5, test: g => g.result === 'W' }, { id: 'loss', label: 'In losses', w: 0.5, test: g => g.result === 'L' || g.result === 'OTL' },
    // one-goal games: decided by one goal or fewer, so ties count too (owner)
    { id: 'close', label: 'One-goal games', w: 0.5, test: g => Math.abs(g.gf - g.ga) <= 1 },
    { id: 'champS', label: 'Keg-winning seasons', w: 0.4, test: g => !!sOf(g.season)?.champion });
  for (const c of [...new Set(games.map(g => g.opponent))].sort()) F.push({ id: 'opp', label: `vs ${tname(c)}`, w: 0.6, test: g => g.opponent === c });
  // time slots by puck drop (owner), labelled by the game's place on the night's schedule: Early Game 6:30–7:55 PM, 2nd Game
  // 8:40–9:15, 3rd Game 10:00–10:15, Late Game 11:15–11:35. Every stat is
  // compared among players with at least 7 games in those games; a slot's nickname goes in front of its leader's stat
  // nickname ("the Early Bird's Closer"). No last place (owner: keep the spotlight positive).
  const slot = g => { const t = g.time || ''; return !t ? null : t < '20:00' ? 'early' : t < '21:30' ? 'm840' : t < '23:00' ? 'm1005' : 'late'; };
  F.push({ id: 'time', label: 'Early Game', w: 0.45, lead: 'Early Bird', test: g => slot(g) === 'early' },
    { id: 'time', label: '2nd Game', w: 0.5, test: g => slot(g) === 'm840' },
    { id: 'time', label: '3rd Game', w: 0.5, test: g => slot(g) === 'm1005' },
    { id: 'time', label: 'Late Game', w: 0.45, lead: 'Night Owl', test: g => slot(g) === 'late' },
    { id: 'time', label: '2nd and 3rd Games', w: 0.45, lead: 'Neutralian', test: g => ['m840', 'm1005'].includes(slot(g)) },
    { id: 'time', label: 'Early and Late Games', w: 0.45, lead: 'X-Tremist', test: g => ['early', 'late'].includes(slot(g)) });

  const out = [];
  const push = (metric, filter, rows, extra = {}) => {
    if (SHOWN[filter.id]?.includes(metric)) return;
    if (['all', 'term'].includes(filter.id) && EVERY_SEASON.includes(metric)) return;
    if (['win', 'gw', 'gws'].includes(metric) && ['wins', 'loss'].includes(filter.id)) return;   // win % in wins is always 100%
    const m = M[metric];
    if (filter.id === 'time' && !extra.min) extra = { ...extra, min: 'at least 7 games' };
    rows = rows.filter(r => r.v != null && (m.asc || m.signed ? true : r.v > 0));
    if (!rows.length) return;
    rows.sort((a, b) => m.asc ? a.v - b.v : b.v - a.v);
    out.push({ metric, m, filter, rows, ...extra });
  };
  const add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
  for (const f of F) {
    const fs = facts.filter(x => f.test(x.g)); if (!fs.length) continue;
    const S = {}; const sk = p => S[p] ||= { gp: 0, g: 0, a: 0, a1: 0, a2: 0, gwg: 0, unast: 0, mpg: 0, mgg: 0, hat: 0, stars: 0, first: 0, pim: 0, w: 0, list: [] };
    const Gl = {}; const gl = p => Gl[p] ||= { gp: 0, w: 0, so: 0, sv: 0, svGames: 0, gaS: 0, ga: 0, low: 0, list: [] };
    for (const x of fs) {
      const { g } = x;
      for (const p of x.sk) { const r = sk(p); const gg = x.goals[p] || 0, aa = x.ast[p] || 0;
        r.list.push(x); r.gp++; r.g += gg; r.a += aa; r.a1 += x.a1[p] || 0; r.a2 += x.a2[p] || 0; r.unast += x.un[p] || 0; r.pim += x.pim[p] || 0;
        if (x.gwg === p) r.gwg++; if (gg + aa >= 2) r.mpg++; if (gg >= 2) r.mgg++; if (gg >= 3) r.hat++; if (g.result === 'W') r.w++;
        g.stars.forEach((st, i) => { if (C.starSlot(st).includes(p)) { r.stars++; if (i === 0) r.first++; } }); }
      if (g.goalie) { const r = gl(g.goalie); r.list.push(x); r.gp++; if (g.result === 'W') r.w++; r.ga += x.gaG;
        if (x.gaG === 0 && !C.shootoutLoss(g)) r.so++; if (x.gaG <= 1) r.low++;
        if (x.saves != null) { r.sv += x.saves; r.svGames++; r.gaS += x.gaG; } }
    }
    // time slots: only players with at least 7 games in those games (owner)
    if (f.id === 'time') { for (const p in S) if (S[p].gp < 7) delete S[p]; for (const p in Gl) if (Gl[p].gp < 7) delete Gl[p]; }
    const skDet = (k, p) => () => { const [keep, cols, show] = SKD[k]; return gameTable(S[p].list.filter(x => keep(x, p)), p, cols, show); };
    const glDet = (k, p) => () => { const [keep, show] = GLD[k]; return gameTable(Gl[p].list.filter(keep), p, ['GA', 'SA', 'Saves'], show); };
    const withDet = (k, rows) => rows.map(r => ({ ...r, det: (SKD[k] ? skDet : glDet)(k, r.p) }));
    const skRows = k => withDet(k, Object.entries(S).map(([p, r]) => ({ p, v: r[k] })));
    for (const k of ['g', 'a', 'gwg', 'mpg', 'mgg', 'hat', 'stars', 'first', 'pim', 'gp']) push(k, f, skRows(k));
    // primary / secondary assists and unassisted goals (owner): counted only from goals whose assists are known goal by goal
    for (const k of ['a1', 'a2', 'unast']) push(k, f, skRows(k), f.id === 'time' ? { min: 'at least 7 games' } : {});
    push('pts', f, withDet('pts', Object.entries(S).map(([p, r]) => ({ p, v: r.g + r.a }))));
    // per-game rates, skaters and goalies alike (owner): 21 games over all games (a career), 7 per season played over a term
    // (3 Fall seasons → 21 Fall games), 3 playoff games, no minimum in championship games, 7 games for every other filter
    const nSeasons = r => new Set(r.list.map(x => x.g.season)).size;
    const need = r => f.id === 'all' ? 21 : f.id === 'term' ? 7 * nSeasons(r) : f.id === 'po' ? 3 : f.id === 'champ' ? 1 : 7;
    const minTxt = f.id === 'all' ? 'at least 21 games' : f.id === 'term' ? 'at least 7 games per season played' : f.id === 'po' ? 'at least 3 playoff games' : f.id === 'champ' ? '' : 'at least 7 games';
    const rated = Object.entries(S).filter(([, r]) => r.gp >= need(r));
    push('gpg', f, withDet('gpg', rated.map(([p, r]) => ({ p, v: r.g / r.gp, n: r.gp }))), { min: minTxt });
    push('ppg', f, withDet('ppg', rated.map(([p, r]) => ({ p, v: (r.g + r.a) / r.gp, n: r.gp }))), { min: minTxt });
    push('win', f, withDet('win', rated.map(([p, r]) => ({ p, v: r.w / r.gp, n: r.gp }))), { min: minTxt });
    push('ag', f, withDet('ag', Object.entries(S).filter(([, r]) => r.gp >= need(r) && r.g >= 1).map(([p, r]) => ({ p, v: r.a / r.g }))), { min: minTxt });
    const glRows = (k, mk) => withDet(mk, Object.entries(Gl).map(([p, r]) => ({ p, v: r[k] })));
    push('gw', f, glRows('w', 'gw')); push('gso', f, glRows('so', 'gso')); push('sv', f, glRows('sv', 'sv')); push('low', f, glRows('low', 'low'));
    // goalies: the same minimums, counted in games in goal (SV%: games in goal with shots recorded)
    const gTxt = minTxt && minTxt.replace(/games?( per season played)?$/, m => `${m.replace(/ per season played/, '')} in goal${/per season/.test(m) ? ' per season played' : ''}`);
    push('gaa', f, withDet('gaa', Object.entries(Gl).filter(([, r]) => r.gp >= need(r)).map(([p, r]) => ({ p, v: r.ga / r.gp }))), { min: gTxt });
    push('svp', f, withDet('svp', Object.entries(Gl).filter(([, r]) => r.svGames >= need(r)).map(([p, r]) => ({ p, v: r.sv / (r.sv + r.gaS) }))), { min: gTxt && gTxt + ' (with shots)' });
    // single-game bests within a time slot
    if (f.id === 'time') {
      const bestIn = (vals, cols) => { const b = {}; for (const x of fs) for (const [p, v] of vals(x)) if ((S[p] || Gl[p]) && (!b[p] || v > b[p].v)) b[p] = { p, v, game: x.g.id, x };
        return Object.values(b).map(({ x, ...q }) => ({ ...q, det: () => gameTable([x], q.p, cols) })); };
      push('bpts', f, bestIn(x => x.sk.filter(p => S[p]).map(p => [p, (x.goals[p] || 0) + (x.ast[p] || 0)]), ['G', 'A', 'PTS']));
      push('bg', f, bestIn(x => x.sk.filter(p => S[p]).map(p => [p, x.goals[p] || 0]), ['G', 'A']));
      push('ba', f, bestIn(x => x.sk.filter(p => S[p]).map(p => [p, x.ast[p] || 0]), ['G', 'A']));
      push('bsv', f, bestIn(x => x.g.goalie && Gl[x.g.goalie] && x.saves != null ? [[x.g.goalie, x.saves]] : [], ['GA', 'SA', 'Saves']));
    }
  }
  // streaks and single-game bests over every logged game, in date order
  const ALL = F[0];
  const streak = (pred, played, cols) => { const best = {}, run = {}, bestRun = {};
    for (const x of facts) for (const p of played(x)) { if (pred(x, p)) { (run[p] ||= []).push(x); if (run[p].length > (best[p] || 0)) { best[p] = run[p].length; bestRun[p] = [...run[p]]; } } else run[p] = []; }
    return Object.entries(best).map(([p, v]) => ({ p, v, span: [bestRun[p][0].g.date, bestRun[p].at(-1).g.date], det: () => gameTable(bestRun[p], p, cols) })); };
  const allPlayed = x => [...x.sk, ...(x.g.goalie ? [x.g.goalie] : [])];
  // Iron Man: every team game in a row, as a skater or the goalie of record
  { const best = {}, run = {}, bestRun = {}; const everyone = new Set(facts.flatMap(allPlayed));
    for (const x of facts) { const here = new Set(allPlayed(x)); for (const p of everyone) { if (here.has(p)) { (run[p] ||= []).push(x); if (run[p].length > (best[p] || 0)) { best[p] = run[p].length; bestRun[p] = [...run[p]]; } } else run[p] = []; } }
    push('iron', ALL, Object.entries(best).map(([p, v]) => ({ p, v, span: [bestRun[p][0].g.date, bestRun[p].at(-1).g.date], det: () => gameTable(bestRun[p], p, ['Pos', 'G', 'A']) }))); }
  push('sg', ALL, streak((x, p) => (x.goals[p] || 0) > 0, x => x.sk, ['G']));
  push('sp', ALL, streak((x, p) => (x.goals[p] || 0) + (x.ast[p] || 0) > 0, x => x.sk, ['G', 'A', 'PTS']));
  push('sa', ALL, streak((x, p) => (x.ast[p] || 0) > 0, x => x.sk, ['A']));
  push('sstar', ALL, streak((x, p) => C.starPeople(x.g).includes(p), allPlayed, ['Squawk Cup']));
  push('gws', ALL, streak((x, p) => x.g.result === 'W', x => x.g.goalie ? [x.g.goalie] : [], ['GA', 'Saves']));
  push('wall', ALL, streak((x, p) => x.gaG <= 2, x => x.g.goalie ? [x.g.goalie] : [], ['GA', 'SA', 'Saves']));
  // Points per game in a set of games minus career points per game (every season, before the game log too); at least 5 games.
  // The teams are worked out season by season from that season's division standings, so an unfinished season uses the
  // standings as they are now and the numbers move week to week.
  //  Big Game Performer: every playoff game, plus regular-season games against the season's top 2 (the other two of the top 3
  //    when the Squawks are top 2). Qualifies at +0.15 or more (owner), not by rank.
  //  Bottom Feeder Merchant / A Benevolent God: regular-season games against the season's bottom 2 (the other two of the bottom
  //    3 when the Squawks are bottom 2); the top 3 highest and the top 3 lowest differences (owner: top 3 for these, no threshold).
  const car = {}; for (const s of seasons) for (const e of s.roster || []) { const l = C.skaterSeasonLine(ix, s, e.player); if (l?.gp) { const r = car[e.player] ||= { gp: 0, pts: 0 }; r.gp += l.gp; r.pts += l.g + l.a; } }
  const pick2 = list => (list.slice(0, 2).includes('WSQ') ? list.slice(0, 3) : list.slice(0, 2)).filter(t => t !== 'WSQ');
  const topT = {}, botT = {};
  for (const s of seasons) { const st = C.seasonStandings(ix.data, s).map(r => r.team); if (!st.length) continue; topT[s.id] = new Set(pick2(st)); botT[s.id] = new Set(pick2([...st].reverse())); }
  const sName = id => ix.seasonById[id]?.name || id;
  const diffRows = (sel, why, teamsBy, word) => { const o = {}; for (const x of facts) if (sel(x.g)) for (const p of x.sk) { const r = o[p] ||= { gp: 0, pts: 0, list: [] }; r.list.push(x); r.gp++; r.pts += (x.goals[p] || 0) + (x.ast[p] || 0); }
    return Object.entries(o).filter(([p, r]) => r.gp >= 5 && car[p]?.gp).map(([p, r]) => { const a = r.pts / r.gp, cp = car[p].pts / car[p].gp;
      return { p, v: a - cp, gp: r.gp, ppg: a, career: cp, note: `${n2(a)} in ${r.gp} games vs ${n2(cp)} over a career`,
        det: () => { const t = gameTable(r.list, p, ['G', 'A', 'PTS'], (x, q) => CELL.PTS(x, q) > 0);
          const seasonsIn = [...new Set(r.list.map(x => x.g.season))];
          t.notes = [`In these games: ${plural(r.pts, 'point')} in ${plural(r.gp, 'game')} = ${n2(a)} per game.`,
            `Career, every season: ${plural(car[p].pts, 'point')} in ${plural(car[p].gp, 'game')} = ${n2(cp)} per game.`,
            `Difference: ${a - cp >= 0 ? '+' : ''}${n2(a - cp)} points per game.`,
            `${word} each season (final standings, or as they stand now for an unfinished season): ${seasonsIn.map(id => `${sName(id)}: ${[...(teamsBy[id] || [])].map(tname).join(', ')}`).join('; ')}.`];
          return t; } }; }); };
  push('bgp', { id: 'allTime', label: 'Playoffs and games against each season\'s top 2', w: 0 },
    diffRows(g => g.playoff || topT[g.season]?.has(g.opponent), g => g.playoff ? 'Playoff game' : 'Top 2 that season', topT, 'Top 2'), { min: 'at least 5 big games', qualify: r => r.v >= 0.15 });
  const bot = diffRows(g => !g.playoff && botT[g.season]?.has(g.opponent), () => 'Bottom 2 that season', botT, 'Bottom 2');
  push('bot', { id: 'allTime', label: 'Regular-season games against each season\'s bottom 2', w: 0 }, bot.filter(r => r.v > 0), { min: 'at least 5 games' });
  // ranked among everyone, but only shown for a player below their career average (owner)
  push('ben', { id: 'allTime', label: 'Regular-season games against each season\'s bottom 2', w: 0 }, bot, { min: 'at least 5 games', qualify: (r, top3) => top3 && r.v < 0 });
  const best = (f, cols) => { const b = {}; for (const x of facts) for (const [p, v] of f(x)) if (v > (b[p]?.v || 0)) b[p] = { p, v, game: x.g.id, x };
    return Object.values(b).map(({ x, ...r }) => ({ ...r, det: () => gameTable([x], r.p, cols) })); };
  push('bpts', ALL, best(x => x.sk.map(p => [p, (x.goals[p] || 0) + (x.ast[p] || 0)]), ['G', 'A', 'PTS']));
  push('bg', ALL, best(x => x.sk.map(p => [p, x.goals[p] || 0]), ['G', 'A']));
  push('ba', ALL, best(x => x.sk.map(p => [p, x.ast[p] || 0]), ['G', 'A']));
  push('bsv', ALL, best(x => x.g.goalie && x.saves != null ? [[x.g.goalie, x.saves]] : [], ['GA', 'SA', 'Saves']));
  // Dynamic Duo: goals where one of the two scored and the other assisted, either way round, over every goal whose
  // assists are known (the game has none left untied to a goal, or the goal was paired from its video).
  { const pr = {}, goalsOf = {}; for (const x of facts) for (const q of x.g.goals.filter(q => !(x.g.assists_unpaired || []).length || q.assists_from)) for (const a of [...new Set([q.a1, q.a2])]) if (a && a !== q.scorer) { const k = [q.scorer, a].sort().join('|'); add(pr, k); (goalsOf[k] ||= []).push([x, q]); }
    push('duo', { ...ALL }, Object.entries(pr).map(([k, v]) => ({ p: k.split('|')[0], pair: k.split('|'), v,
      det: () => ({ head: ['Date', 'Opponent', 'Result', 'Scored', 'Assisted'], rows: goalsOf[k].map(([x, q]) => [{ g: x.g.id }, { t: x.g.opponent }, { r: x.g.id }, { p: q.scorer }, { ps: [q.a1, q.a2].filter(Boolean) }]), foot: [plural(v, 'goal'), '', '', '', ''] }) }))); }
  // season totals, every season (before the game log too)
  const lines = []; for (const s of seasons) for (const e of s.roster || []) { const l = C.skaterSeasonLine(ix, s, e.player); if (l && l.gp) lines.push({ s, p: e.player, l, pos: e.pos }); }
  // breakdown for season-total stats: the player's season lines that count, with totals
  const seasonTable = (p, sel, show = l => l.g + l.a > 0) => { const ls = lines.filter(x => x.p === p && sel(x)), shown = ls.filter(x => show(x.l));
    return { head: ['Season', 'Pos', 'GP', 'G', 'A', 'PTS'], rows: shown.map(x => [{ s: x.s.id }, x.pos || '', x.l.gp, x.l.g, x.l.a, x.l.g + x.l.a]),
      foot: [{ count: plural(ls.length, 'season'), sub: shown.length < ls.length ? 'Only seasons with relevant stats shown' : '' }, '', ...['gp', 'g', 'a'].map(k => ls.reduce((t, x) => t + x.l[k], 0)), ls.reduce((t, x) => t + x.l.g + x.l.a, 0)] }; };
  const tot = (sel, k) => { const o = {}; for (const x of lines) if (sel(x)) add(o, x.p, k(x.l)); return Object.entries(o).map(([p, v]) => ({ p, v, det: () => seasonTable(p, sel, l => k(l) > 0) })); };
  const first = seasons[0]?.name;
  // ratios from season totals: goals per assist and assists per goal, at least 7 games (half a season, owner) and at least
  // one of whatever is divided by
  const ratio = (sel, num, den) => { const o = {}; for (const x of lines) if (sel(x)) { const r = o[x.p] ||= { g: 0, a: 0, gp: 0 }; r.g += x.l.g; r.a += x.l.a; r.gp += x.l.gp; }
    return Object.entries(o).filter(([, r]) => r.gp >= 7 && r[den] >= 1).map(([p, r]) => ({ p, v: r[num] / r[den], det: () => seasonTable(p, sel) })); };
  const legacyEnd = seasons.filter(s => s.tracking !== 'game-log').at(-1)?.name;
  const totalFilters = [
    ...['Winter', 'Summer', 'Fall'].map(t => ({ f: { id: 'termAll', label: `${t} seasons`, w: 0.35 }, sel: x => x.s.term === t })),
    ...[...new Set(seasons.map(s => s.year))].map(y => ({ f: { id: 'year', label: `Calendar year ${y} (${seasons.filter(s => s.year === y).map(s => s.term).join(', ')})`, w: 0.35 }, sel: x => x.s.year === y })),
    { f: { id: 'allTime', label: 'Every season', w: 0 }, sel: () => true, only: ['dpts', 'tgpa', 'tag'] },
  ];
  for (const { f, sel, only } of totalFilters) {
    const want = k => !only || only.includes(k);
    if (want('tg')) push('tg', f, tot(sel, l => l.g)); if (want('ta')) push('ta', f, tot(sel, l => l.a)); if (want('tpts')) push('tpts', f, tot(sel, l => l.g + l.a));
    if (want('dpts')) push('dpts', f.id === 'allTime' ? { ...f, label: 'Seasons listed on defense' } : { ...f, label: `${f.label}, seasons listed on defense` }, tot(x => sel(x) && x.pos === 'D', l => l.g + l.a));
    if (f.id === 'termAll' || f.id === 'year') {   // per-game averages from every season's totals (owner's rule for minimums)
      const o = {}; for (const x of lines) if (sel(x)) { const q = o[x.p] ||= { g: 0, a: 0, gp: 0, n: 0 }; q.g += x.l.g; q.a += x.l.a; q.gp += x.l.gp; q.n++; }
      const ok = Object.entries(o).filter(([, q]) => q.gp >= (f.id === 'termAll' ? 7 * q.n : 7)), mt = f.id === 'termAll' ? 'at least 7 games per season played' : 'at least 7 games';
      push('tgpg', f, ok.map(([p, q]) => ({ p, v: q.g / q.gp, det: () => seasonTable(p, sel) })), { min: mt });
      push('tppg', f, ok.map(([p, q]) => ({ p, v: (q.g + q.a) / q.gp, det: () => seasonTable(p, sel) })), { min: mt });
    }
    if (want('tgpa')) push('tgpa', f, ratio(sel, 'g', 'a'), { min: 'at least 7 games' });
    if (want('tag')) push('tag', f, ratio(sel, 'a', 'g'), { min: 'at least 7 games' });
  }
  { const b = {}; for (const x of lines) if (x.l.gp >= 7) { const v = x.l.g / x.l.gp; if (v > (b[x.p]?.v || 0)) b[x.p] = { p: x.p, v, season: x.s.name, det: () => seasonTable(x.p, y => y === x) }; }
    push('pace', { id: 'allTime', label: 'Best single season', w: 0 }, Object.values(b), { min: 'at least 7 games that season' }); }
  { const o = {}; for (const s of seasons) if (s.tracking === 'game-log') for (const p of Object.keys(ix.players)) {
      const a = C.skaterSeasonLine(ix, s, p), b = C.goalieSeasonLine(ix, s, p);   // a goalie's stars sit on the goalie line
      if ((a?.gp || 0) + (b?.gp || 0) > 0) { const r = o[p] ||= { n: 0, cup: 0, rows: [] }; const cup = (a?.cup || 0) + (b?.cup || 0); r.n++; r.cup += cup; r.rows.push([{ s: s.id }, (a?.gp || 0) + (b?.gp || 0), cup]); } }
    push('glue', { id: 'allTime', label: 'Per season played', w: 0 }, Object.entries(o).filter(([, r]) => r.n >= 2).map(([p, r]) => ({ p, v: r.cup / r.n,
      det: () => ({ head: ['Season', 'GP', 'Cup points'], rows: r.rows.filter(x => x[2] > 0), foot: [{ count: plural(r.n, 'season'), sub: r.rows.some(x => !x[2]) ? 'Only seasons with relevant stats shown' : '' }, r.rows.reduce((t, x) => t + x[1], 0), r.cup], notes: [`${r.cup} Cup points ÷ ${plural(r.n, 'season')} = ${n2(r.cup / r.n)} per season.`] }) })), { min: 'at least 2 seasons' }); }
  { const gls = []; for (const s of seasons) for (const e of s.roster || []) if (e.pos === 'G') { const l = C.goalieSeasonLine(ix, s, e.player); if (l && l.gp) gls.push({ s, p: e.player, l }); }
    const gTable = (p, sel) => { const ls = gls.filter(x => x.p === p && sel(x)), shown = ls.filter(x => x.l.w > 0);
      return { head: ['Season', 'GP', 'W', 'GA'], rows: shown.map(x => [{ s: x.s.id }, x.l.gp, x.l.w || 0, x.l.ga]), foot: [{ count: plural(ls.length, 'season'), sub: shown.length < ls.length ? 'Only seasons with relevant stats shown' : '' }, ...['gp', 'w', 'ga'].map(k => ls.reduce((t, x) => t + (x.l[k] || 0), 0))] }; };
    const gw = (sel) => { const o = {}; for (const x of gls) if (sel(x)) add(o, x.p, x.l.w || 0); return Object.entries(o).map(([p, v]) => ({ p, v, det: () => gTable(p, sel) })); };
    for (const t of ['Winter', 'Summer', 'Fall']) push('tgw', { id: 'termAll', label: `${t} seasons`, w: 0.35 }, gw(x => x.s.term === t));
    for (const y of [...new Set(seasons.map(s => s.year))]) push('tgw', { id: 'year', label: `Calendar year ${y}`, w: 0.35 }, gw(x => x.s.year === y)); }
  return out;
}

// Nicknames that are names: the card sentence leaves out "the" before them (owner).
export const NAMES = new Set(['Shooter McGavin', 'Johnny Appleseed', '2026 Connor McDavid', 'Malus Sieversii', 'Tommy Tightwad', 'Mr. Nice Guy', 'Dorothy', 'Malcolm in the Middle']);
// Filter nicknames (owner's doc "Spotlight nicknames"): put in front of the leader's stat nickname.
const TERM_NICK = { Winter: 'Seasonal Optimist', Summer: 'Beach Bum', Fall: 'Pumpkin Spiced Latte' };
const FILTER_NICK = { home: 'Homecoming King', away: 'Road Warrior', wins: 'Front Runner', loss: "Cap'n of a Sinking Ship", close: 'Tommy Tightwad', champS: 'Ship Leader' };
const METRIC_NICK = { bgp: 'Goliath Killer', bot: 'Bottom Feeder', ben: 'Mr. Nice Guy', dpts: 'Lockdown Defender' };
export function filterNick(b) {
  if (METRIC_NICK[b.metric]) return METRIC_NICK[b.metric];
  if (b.filter.lead) return b.filter.lead;
  if (b.filter.id === 'term' || b.filter.id === 'termAll') return TERM_NICK[b.filter.label.split(' ')[0]] || null;
  return FILTER_NICK[b.filter.id] || null;
}
// The card's sentence: "[Player] is the [Filter nickname]'s [Stat nickname]", "the" left out before a name; the stat
// nickname alone when the filter has none; "are" for a pair (owner).
export function sentence(b, names) {
  const fn = filterNick(b), sn = b.m.nick, art = x => NAMES.has(x) ? '' : 'the ';
  return { lead: `${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'} ${art(fn || sn)}`.trimEnd(), nick: fn ? `${fn}'s ${sn}` : sn };
}
// Every stat each player leads (or shares the lead in), best first.
export function candidates(bds, inRotation = () => true) {
  const by = {};
  for (const b of bds) {
    const better = r => b.m.asc ? b.rows.filter(x => x.v < r.v).length : b.rows.filter(x => x.v > r.v).length;
    const atOrAbove = r => b.m.asc ? b.rows.filter(x => x.v <= r.v).length : b.rows.filter(x => x.v >= r.v).length;
    for (const r of b.rows) {
      const inTop3 = atOrAbove(r) <= 3, leads = better(r) === 0;
      if (b.qualify ? !b.qualify(r, inTop3) : !leads) { if (b.qualify) continue; break; }
      const rank = better(r) + 1;
      const small = !b.m.rate && r.v <= 1 ? 0.8 : 0;          // "1 goal" is rarely worth a spotlight
      const score = (rank - 1) + b.filter.w + (b.m.kind || 0) + small + (b.m.rate && b.rows.length < 5 ? 0.6 : 0) + (atOrAbove(r) > rank ? 0.3 : 0);   // sharing the spot counts against it
      const fn = filterNick(b), nick = fn ? `${fn}'s ${b.m.nick}` : b.m.nick;
      for (const p of r.pair || [r.p]) (by[p] ||= []).push({ b, r, rank, score, tied: atOrAbove(r) - rank, nick });
    }
  }
  // a Dynamic Duo row goes to only one of the two, so the pair isn't spotlighted twice a cycle: a player in the rotation over
  // one who isn't, then the one with fewer other picks
  for (const b of bds) for (const r of b.rows) if (r.pair) {
    const [x, y] = r.pair, ax = inRotation(x), ay = inRotation(y), nx = (by[x] || []).length, ny = (by[y] || []).length;
    const drop = ax !== ay ? (ax ? y : x) : nx < ny || (nx === ny && x < y) ? y : x;
    if (by[drop]) by[drop] = by[drop].filter(c => c.r !== r);
  }
  for (const p in by) {
    by[p].sort((x, y) => x.score - y.score || x.b.metric.localeCompare(y.b.metric));
    // one pick per nickname, so the stats offered for a player are all different
    const seen = new Set(); by[p] = by[p].filter(c => !seen.has(c.nick) && seen.add(c.nick));
  }
  return by;
}

// Who's in the rotation: active players (on the latest season's roster, as on the Players page). Rankings still compare
// against everyone who has played for the Squawks.
export function pool(ix, C) {
  const ps = new Set((C.latestSeason(ix).roster || []).map(e => e.player));
  // a fixed shuffle (by a hash of the id) so the order isn't alphabetical but stays the same every day
  const h = s => { let x = 2166136261; for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); return x >>> 0; };
  return [...ps].sort((a, b) => h(a) - h(b) || a.localeCompare(b));
}

// Day number in Los Angeles (changes at midnight Pacific).
export function laDay(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
  return Math.floor(Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5);
}

export function pick(ix, C, day = laDay()) {
  const P = pool(ix, C); if (!P.length) return null;
  const by = candidates(boards(ix, C));
  const pid = P[((day % P.length) + P.length) % P.length], cycle = Math.floor(day / P.length);
  const list = by[pid] || [];
  const c = list.length ? list[cycle % Math.min(4, list.length)] : null;
  return { pid, c, day, poolSize: P.length };
}

export const fmtValue = (b, v) => b.m.fmt(v);
export const ordinal = ORD;
