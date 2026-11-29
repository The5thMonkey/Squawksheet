// Quick-fill lineups from a BenchApp "Lines Layout" PDF (print the BenchApp lineup page to PDF).
// The page has slots labelled LW / C / RW (up to 4 lines), LD / RD (up to 3 pairs) and G / G2,
// each followed by the player's name and jersey number. Header: "Home (home) vs. Away (away)" and "Fri, Nov 27".
// pdf.js (Mozilla, Apache-2.0) is bundled in js/vendor/pdfjs and only loaded when a file is picked.

const LABELS = new Set(['LW', 'C', 'RW', 'LD', 'RD', 'G', 'G2']);
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

let pdfjs = null;
async function loadPdfjs() {
  if (pdfjs) return pdfjs;
  const base = new URL('./vendor/pdfjs/', import.meta.url);
  pdfjs = await import(new URL('pdf.min.mjs', base).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  return pdfjs;
}

// Text items of page 1 as { str, x, y, w, h }.
export async function pdfItems(file) {
  const lib = await loadPdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  return tc.items.filter(it => it.str && it.str.trim()).map(it => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 }));
}

// Group glyph runs into lines (labels sit ~2pt above their names, so lines are bands, not exact y's),
// then into chunks split by wide gaps. A small gap is a space between words.
function lines(items) {
  const sorted = [...items].sort((a, b) => b.y - a.y);
  const out = [];
  for (const it of sorted) {
    const ln = out.find(l => Math.abs(l.y - it.y) <= Math.max(3, it.h * 0.35));
    if (ln) ln.items.push(it); else out.push({ y: it.y, items: [it] });
  }
  return out.map(l => {
    const its = l.items.sort((a, b) => a.x - b.x), chunks = [];
    let cur = null, end = -Infinity;
    for (const it of its) {
      const gap = it.x - end, big = Math.max(6, it.h * 0.45);
      if (!cur || gap > big) { cur = { text: it.str, x: it.x }; chunks.push(cur); }
      else cur.text += (gap > Math.max(1, it.h * 0.12) && !/\s$/.test(cur.text) ? ' ' : '') + it.str;
      end = it.x + it.w;
    }
    for (const c of chunks) c.text = c.text.replace(/\s+/g, ' ').trim();
    return { y: l.y, chunks };
  });
}

// -> { home, away, ourSide, opponentName, month, day, time, slots: { LW: [{name, number}|null, ...], ... } }
export function parseLineup(items) {
  const ls = lines(items);
  const slots = { LW: [], C: [], RW: [], LD: [], RD: [], G: [], G2: [] };
  let header = null, month = null, day = null, time = null;
  for (const l of ls) {
    const all = l.chunks.map(c => c.text).join(' ');
    const hm = all.replace(/\s+/g, ' ').match(/^(.+?)\s*\((home|away)\)\s*vs\.?\s*(.+?)\s*\((home|away)\)/i);
    if (hm && !header) header = { a: hm[1].trim(), aSide: hm[2].toLowerCase(), b: hm[3].trim(), bSide: hm[4].toLowerCase() };
    const dm = all.replace(/\s+/g, '').match(/(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(\d{1,2})/i);
    if (dm && month == null) { month = MONTHS[dm[1].toLowerCase()]; day = +dm[2]; }
    const tm = all.replace(/\s+/g, '').match(/^(?:.*?)(\d{1,2}):(\d{2})(AM|PM)$/i);
    if (tm && time == null && !/\//.test(all)) { let h = +tm[1] % 12; if (/pm/i.test(tm[3])) h += 12; time = `${String(h).padStart(2, '0')}:${tm[2]}`; }
    // slots: a label chunk, then an optional name chunk, then an optional number chunk
    const cs = l.chunks;
    for (let i = 0; i < cs.length; i++) {
      const lab = cs[i].text.replace(/\s/g, '').toUpperCase();
      if (!LABELS.has(lab)) continue;
      let name = null, number = null, j = i + 1;
      if (j < cs.length && !LABELS.has(cs[j].text.replace(/\s/g, '').toUpperCase()) && !/^\d{1,3}$/.test(cs[j].text)) name = cs[j++].text;
      if (j < cs.length && /^\d{1,3}$/.test(cs[j].text)) number = cs[j++].text;
      slots[lab].push(name ? { name, number } : null);
      i = j - 1;
    }
  }
  const count = Object.values(slots).reduce((n, a) => n + a.length, 0);
  if (count < 3) throw new Error("This doesn't look like a BenchApp lineup PDF (no LW / C / RW / LD / RD / G slots found).");
  return { header, month, day, time, slots };
}

// Match a lineup name to a player id. Order: exact name or nickname; jersey number on the season
// roster plus last name; last name alone if only one player on the season roster has it.
export function matchPlayer(data, season, name, number) {
  const n = norm(name); if (!n) return null;
  const exact = data.players.filter(p => norm(p.name) === n || (p.nicknames || []).some(k => norm(k) === n));
  if (exact.length === 1) return exact[0].id;
  const ros = (season?.roster || []).map(e => ({ e, p: data.players.find(p => p.id === e.player) })).filter(x => x.p);
  const last = p => norm(p.name.trim().split(/\s+/).at(-1));
  const pool = exact.length > 1 ? ros.filter(x => exact.includes(x.p)) : ros;
  const byNum = pool.filter(x => number != null && String(x.e.number ?? x.p.number ?? '') === String(number) && n.endsWith(last(x.p)));
  if (byNum.length === 1) return byNum[0].p.id;
  const byLast = pool.filter(x => n.endsWith(last(x.p)));
  if (byLast.length === 1) return byLast[0].p.id;
  const anyNum = data.players.filter(p => number != null && String(p.number ?? '') === String(number) && n.endsWith(last(p)));
  if (anyNum.length === 1) return anyNum[0].id;
  return null;
}

// Turns a parsed PDF into the site's lineup shape, plus what couldn't be matched.
export function toLineup(data, season, parsed) {
  const S = parsed.slots, missing = [], matched = [];
  const pick = s => { if (!s) return null; const id = matchPlayer(data, season, s.name, s.number); if (id) matched.push(id); else missing.push(`${s.name}${s.number ? ' #' + s.number : ''}`); return id; };
  const nF = Math.min(4, Math.max(S.LW.length, S.C.length, S.RW.length)), nD = Math.min(3, Math.max(S.LD.length, S.RD.length));
  const f = [], d = [];
  for (let i = 0; i < nF; i++) f.push([pick(S.LW[i]), pick(S.C[i]), pick(S.RW[i])]);
  for (let i = 0; i < nD; i++) d.push([pick(S.LD[i]), pick(S.RD[i])]);
  // drop empty lines at the end, keeping at least one of each so the form still has slots
  while (f.length > 1 && !f.at(-1).some(Boolean)) f.pop();
  while (d.length > 1 && !d.at(-1).some(Boolean)) d.pop();
  if (!f.length) f.push([null, null, null]); if (!d.length) d.push([null, null]);
  const g = [pick(S.G[0]), pick(S.G2[0] ?? S.G[1])];
  if (!g[1]) g.pop();
  const dupes = matched.filter((p, i) => matched.indexOf(p) !== i);
  return { lineup: { f, d, g }, missing, dupes: [...new Set(dupes)] };
}

// The opponent and date from the header, for finding the right game.
export function gameHint(data, parsed) {
  const h = parsed.header; let opponent = null, opponentName = null;
  if (h) {
    const isUs = s => /squawk/i.test(s);
    opponentName = isUs(h.a) ? h.b : isUs(h.b) ? h.a : null;
    if (opponentName) { const k = norm(opponentName); opponent = Object.keys(data.teams).find(c => norm(data.teams[c]) === k) || null; }
  }
  return { opponent, opponentName, month: parsed.month, day: parsed.day, time: parsed.time };
}
