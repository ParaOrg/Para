// Where the load's main-thread time goes: a CPU profile's self time by source (source-mapped to
// src/ or the package), and the long animation frames' scripts, source-mapped.
//   node where.mjs <profile.cpuprofile> [untilMs]
//   node where.mjs --loaf <results.json> <visit kind>
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sourceMapJs from '/home/user/Para/node_modules/source-map-js/source-map.js';

const { SourceMapConsumer } = sourceMapJs;
const HERE = dirname(fileURLToPath(import.meta.url));
const consumers = new Map();
function consumer(url) {
  const m = /\/assets\/([^/?#]+\.js)/.exec(url ?? '');
  if (!m) return null;
  if (!consumers.has(m[1])) {
    const f = join(HERE, 'site', 'assets', `${m[1]}.map`);
    consumers.set(m[1], existsSync(f) ? new SourceMapConsumer(JSON.parse(readFileSync(f, 'utf8'))) : null);
  }
  return consumers.get(m[1]);
}
function place(url, line, col) {
  const c = consumer(url);
  if (!c) return { file: url ? url.replace(/^https?:\/\/[^/]+/, '') : '(native)', fn: null };
  const o = c.originalPositionFor({ line: line + 1, column: col });
  let file = o.source ?? '?';
  file = file.replace(/^.*node_modules\//, 'npm:').replace(/^(\.\.\/)+/, '');
  return { file, fn: o.name, line: o.line };
}
const lineStarts = new Map();
function placeAt(url, offset) {
  const m = /\/assets\/([^/?#]+\.js)/.exec(url ?? '');
  if (!m) return { file: url };
  if (!lineStarts.has(m[1])) {
    const f = join(HERE, 'site', 'assets', m[1]);
    const text = existsSync(f) ? readFileSync(f, 'utf8') : '';
    const starts = [0];
    for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
    lineStarts.set(m[1], starts);
  }
  const starts = lineStarts.get(m[1]);
  let line = 0;
  while (line + 1 < starts.length && starts[line + 1] <= offset) line++;
  return place(url, line, offset - starts[line]);
}
const group = (file) => {
  if (file.startsWith('npm:maplibre-gl')) return 'maplibre';
  if (file.startsWith('npm:react-dom') || file.startsWith('npm:scheduler') || file.startsWith('npm:react')) return 'react';
  if (file.startsWith('npm:zod')) return 'zod';
  if (file.startsWith('npm:')) return file.split('/')[0];
  if (file.includes('src/')) return file.replace(/^.*?src\//, 'src/').split('/').slice(0, 3).join('/');
  return file;
};

if (process.argv[2] === '--loaf') {
  const d = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const kind = process.argv[4] ?? 'first';
  const byScript = new Map();
  for (const run of d.runs) {
    const v = run[kind];
    for (const l of v.loafs) {
      if (l.start > (v.settledAt ?? 1e9)) continue;
      for (const s of l.scripts) {
        if (s.dur < 5) continue;
        // sourceCharPosition is a character offset; the built chunks are one line long
        const p = s.pos >= 0 ? placeAt(s.url, s.pos) : { file: s.url };
        const key = `${s.type} ${s.inv?.slice(0, 50)} → ${p.file}${p.line ? `:${p.line}` : ''} ${p.fn ?? s.fn ?? ''}`;
        const e = byScript.get(key) ?? { ms: 0, n: 0, max: 0 };
        e.ms += s.dur;
        e.n++;
        e.max = Math.max(e.max, s.dur);
        byScript.set(key, e);
      }
    }
  }
  const runs = d.runs.length;
  for (const [k, e] of [...byScript].sort((a, b) => b[1].ms - a[1].ms).slice(0, 25))
    console.log(`${Math.round(e.ms / runs)} ms/run  max ${e.max}  n ${e.n}  ${k}`);
  process.exit(0);
}

const prof = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const until = Number(process.argv[3] ?? Infinity) * 1000; // µs
const byId = new Map(prof.nodes.map((n) => [n.id, n]));
const self = new Map();
let t = prof.startTime;
const t0 = prof.startTime;
for (let i = 0; i < prof.samples.length; i++) {
  t += prof.timeDeltas[i];
  if (t - t0 > until) break;
  const n = byId.get(prof.samples[i]);
  const dt = prof.timeDeltas[i + 1] ?? 0;
  self.set(n, (self.get(n) ?? 0) + dt);
}
const byGroup = new Map();
const byFn = new Map();
for (const [n, us] of self) {
  const cf = n.callFrame;
  let key;
  let fnKey;
  if (!cf.url) {
    key = `(${cf.functionName || 'program'})`;
    fnKey = key;
  } else {
    const p = place(cf.url, cf.lineNumber, cf.columnNumber);
    key = group(p.file);
    fnKey = `${p.file}:${p.line ?? '?'} ${p.fn ?? cf.functionName}`;
  }
  byGroup.set(key, (byGroup.get(key) ?? 0) + us);
  byFn.set(fnKey, (byFn.get(fnKey) ?? 0) + us);
}
const total = [...self.values()].reduce((a, b) => a + b, 0);
console.log(`total sampled ${Math.round(total / 1000)} ms (CPU throttled time)`);
for (const [k, us] of [...byGroup].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`${String(Math.round(us / 1000)).padStart(6)} ms  ${k}`);
console.log('--- top functions (self)');
for (const [k, us] of [...byFn].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`${String(Math.round(us / 1000)).padStart(6)} ms  ${k}`);
