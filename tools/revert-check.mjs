// Flags a push that puts back values the data had before a later change (the sign of an upload made from an old copy).
// Compares data/squawks.json in the pushed commit with the version before it: any value that changed back to what it
// was in an earlier version (and had been changed since) is reported, and the check fails so it shows as a red X.
// Usage: node tools/revert-check.mjs [commit]   (default HEAD; needs git history, e.g. checkout fetch-depth 60)
import { execFileSync } from 'node:child_process';

const FILE = 'data/squawks.json';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 });
const at = rev => { try { return JSON.parse(git('show', `${rev}:${FILE}`)); } catch { return null; } };

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const keyed = a => Array.isArray(a) && a.length > 0 && a.every(isObj);
// same record keys as the stats entry page's merge: id, or season/teams/date/slot for league rows
function recKeys(arr) { const seen = {}; return arr.map(x => { const k = x.id != null ? 'id:' + x.id : [x.season, x.home, x.away, x.date || '', x.slot || '', x.time || '', x.playoff ? 1 : 0, x.player || '', x.team || ''].join('|'); seen[k] = (seen[k] || 0) + 1; return k + '#' + seen[k]; }); }
function flat(v, path = '', out = new Map()) {
  if (keyed(v)) { out.set(path, '<records>'); const ks = recKeys(v); v.forEach((x, i) => flat(x, `${path}[${ks[i]}]`, out)); }   // marker so an empty list that gets filled isn't read as removed
  else if (isObj(v)) for (const k of Object.keys(v)) flat(v[k], `${path}.${k}`, out);
  else out.set(path, JSON.stringify(v));
  return out;
}

const head = process.argv[2] || 'HEAD';
const revs = git('log', '--format=%H', '-n', '60', head, '--', FILE).trim().split('\n').filter(Boolean);
const headSha = git('rev-parse', head).trim();
if (revs[0] !== headSha) { console.log('✓ this push does not change data/squawks.json'); process.exit(0); }
if (revs.length < 3) { console.log('✓ not enough history to compare'); process.exit(0); }
const now = flat(at(revs[0])), prev = flat(at(revs[1]));
const changed = [...new Set([...now.keys(), ...prev.keys()])].filter(k => now.get(k) !== prev.get(k));
const older = revs.slice(2).map(r => ({ r, f: flat(at(r) || {}) }));
// A record whose date, slot or time was filled in or corrected moves to a new key: its old key reads as removed, which
// isn't a revert. Records of the same list with the same teams and season that appear under a new key count as moved.
const recOf = k => { const m = k.match(/^(.*?\[)([^\]]*)\]/); return m && !m[2].startsWith('id:') ? m : null; };
const loose = (list, key) => { const f = key.replace(/#\d+$/, '').split('|'); return list + [f[0], f[1], f[2], f[6], f[7], f[8]].join('|'); };
const added = new Set(); for (const k of now.keys()) if (!prev.has(k)) { const m = recOf(k); if (m) added.add(loose(m[1], m[2])); }
const back = [];
for (const k of changed) {
  const v = now.get(k);
  if (v === undefined) { const m = recOf(k); if (m && added.has(loose(m[1], m[2]))) continue; }
  const hit = older.find(o => o.f.get(k) === v);
  if (hit) back.push({ k, from: prev.get(k), to: v, was: hit.r.slice(0, 7) });
}
// a push that puts values back on purpose (e.g. undoing a bad upload) says so with [restore] in the commit message
if (back.length && /\[restore\]/i.test(git('log', '-1', '--format=%B', head))) { console.log(`✓ ${back.length} value(s) restored on purpose ([restore] in the commit message)`); process.exit(0); }
if (!back.length) { console.log(`✓ no values went back to an earlier version (${changed.length} changed)`); process.exit(0); }
console.log(`✗ ${back.length} value(s) in this push went back to what they were in an earlier version.`);
console.log('  This usually means the file was made from an old copy (for example a draft saved in the browser).');
console.log('  If it was on purpose, ignore this; otherwise put the newer values back.\n');
for (const b of back.slice(0, 60)) console.log(`  ${b.k}\n      now ${b.to ?? '(removed)'}   was ${b.from ?? '(missing)'}   (same as ${b.was})`);
if (back.length > 60) console.log(`  … and ${back.length - 60} more`);
process.exit(1);
