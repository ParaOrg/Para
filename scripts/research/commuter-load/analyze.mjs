// Reads results/*.json and prints the tables the report quotes.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const only = process.argv[2];
const files = readdirSync(join(HERE, 'results')).filter((f) => f.endsWith('.json') && (!only || f.includes(only)));

const median = (xs) => {
  const s = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const fmt = (xs, unit = 's') => {
  const n = xs.filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (!n.length) return '—';
  const m = median(n);
  const f = (v) => (unit === 's' ? (v / 1000).toFixed(1) : unit === 'kB' ? Math.round(v / 1024) : Math.round(v));
  return n.length > 1 && Math.max(...n) - Math.min(...n) > (unit === 's' ? 150 : 0) ? `${f(m)} (${f(Math.min(...n))}–${f(Math.max(...n))})` : `${f(m)}`;
};

export function category(e) {
  const p = e.path.split('?')[0];
  if (e.server === 4186) {
    if (p.startsWith('/styles/')) return 'style';
    if (p.startsWith('/assets/sprites')) return 'sprite';
    if (p.startsWith('/assets/fonts')) return 'glyphs';
    if (/^\/\d+\/\d+\/\d+\.pbf$/.test(p)) return 'tiles';
    return 'basemap-other';
  }
  if (e.referer.endsWith('/sw.js')) return 'precache';
  if (e.dest === 'serviceworker' || p === '/sw.js' || p.startsWith('/workbox-')) return 'sw';
  if (e.dest === 'document' || p.endsWith('.html') || p === '/') return 'html';
  if (p.endsWith('.js')) return 'js';
  if (p.endsWith('.css')) return 'css';
  if (p.endsWith('.woff2')) return 'fonts';
  if (p === '/data/index.v6.json') return 'index';
  if (p.startsWith('/data/lines/')) return 'lines';
  if (p.startsWith('/data/')) return 'data-other';
  return 'images-other';
}
const CATS = ['html', 'js', 'css', 'fonts', 'style', 'sprite', 'glyphs', 'tiles', 'index', 'lines', 'data-other', 'images-other', 'sw', 'precache'];

const tbt = (v, until) => v.longTasks.filter((t) => t.start < until).reduce((s, t) => s + Math.max(0, t.dur - 50), 0);

for (const f of files.sort()) {
  const d = JSON.parse(readFileSync(join(HERE, 'results', f), 'utf8'));
  console.log(`\n## ${d.cell}  (${d.runs.length} runs)`);
  const kinds = Object.keys(d.runs[0]);
  const rows = [
    ['first paint (FCP)', (v) => v.marks.fcp],
    ['app JS run (first render)', (v) => v.marks.appRendered],
    ['index in + parsed', (v) => v.marks.dataIn],
    ['map made', (v) => v.marks.mapMade],
    ['style loaded', (v) => v.marks.styleLoaded],
    ['first map frame', (v) => v.marks.firstFrame],
    ['routes drawn', (v) => v.marks.routesDrawn],
    ['"Loading map…" gone', (v) => v.marks.loadingGone],
    ['hotspots drawn', (v) => v.marks.hotspotsDrawn],
    ['first basemap tiles drawn', (v) => v.marks.basemapDrawn],
    ['basemap labels placed', (v) => v.marks.labelsPlaced],
    ['basemap complete', (v) => v.marks.basemapComplete],
    ['map load event', (v) => v.marks.mapLoad],
    ['first idle', (v) => v.marks.firstIdle],
    ['install dialog shown', (v) => v.marks.installPrompt],
    ['settled', (v) => v.settledAt],
    ['index request done', (v) => v.requests.find((r) => r.path === '/data/index.v6.json')?.end],
    ['last opening JS done', (v) => Math.max(...v.requests.filter((r) => category(r) === 'js' && r.start < (v.marks.appRendered ?? 1e9)).map((r) => r.end ?? 0))],
  ];
  const head = `| | ${kinds.join(' | ')} |`;
  console.log(head);
  console.log(`|---|${kinds.map(() => '---').join('|')}|`);
  for (const [name, get] of rows)
    console.log(`| ${name} | ${kinds.map((k) => fmt(d.runs.map((r) => (r[k] ? get(r[k]) : null)))).join(' | ')} |`);
  const ms = [
    ['TBT to settled (ms)', (v) => tbt(v, v.settledAt ?? 1e9)],
    ['TBT to routes drawn (ms)', (v) => tbt(v, v.marks.routesDrawn ?? 1e9)],
    ['longest task (ms)', (v) => Math.max(0, ...v.longTasks.map((t) => t.dur))],
    ['long tasks (n)', (v) => v.longTasks.length],
    ['GL programs linked', (v) => v.gl.compiles],
    ['GL compile/link calls (ms)', (v) => v.gl.compileMs],
    ['GL first draws ≥ 20 ms (ms sum)', (v) => v.gl.firstDraws.filter((x) => x.ms >= 20).reduce((s, x) => s + x.ms, 0)],
    ['map frames to settled', (v) => v.frames],
    ['requests', (v) => v.requests.length],
    ['tiles requested', (v) => v.requests.filter((r) => category(r) === 'tiles').length],
    ['capped (1 = never settled)', (v) => (v.capped ? 1 : 0)],
  ];
  for (const [name, get] of ms)
    console.log(`| ${name} | ${kinds.map((k) => fmt(d.runs.map((r) => (r[k] ? get(r[k]) : null)), 'n')).join(' | ')} |`);
  for (const c of CATS) {
    const vals = kinds.map((k) => d.runs.map((r) => (r[k] ? r[k].requests.filter((e) => category(e) === c).reduce((s, e) => s + e.bytes, 0) : null)));
    if (vals.flat().every((v) => !v)) continue;
    console.log(`| kB ${c} | ${vals.map((v) => fmt(v, 'kB')).join(' | ')} |`);
  }
  console.log(`| kB total (to settled) | ${kinds.map((k) => fmt(d.runs.map((r) => r[k]?.requests.reduce((s, e) => s + e.bytes, 0)), 'kB')).join(' | ')} |`);
  console.log(`| kB before routes drawn | ${kinds.map((k) => fmt(d.runs.map((r) => r[k]?.requests.filter((e) => e.start < (r[k].marks.routesDrawn ?? 1e9)).reduce((s, e) => s + e.bytes, 0)), 'kB')).join(' | ')} |`);
  const first = d.runs.map((r) => r.first);
  if (first[0].sw) {
    const swb = first.map((v) => v.sw.requests.reduce((s, e) => s + e.bytes, 0) + v.requests.filter((e) => ['precache', 'sw'].includes(category(e))).reduce((s, e) => s + e.bytes, 0));
    console.log(`| first visit: worker install + precache after settle, kB | ${fmt(swb, 'kB')} | ready ${fmt(first.map((v) => v.sw.readyAfterSettleMs))} s after settled |`);
    const cats = {};
    for (const e of first[0].sw.requests) cats[category(e)] = (cats[category(e)] ?? 0) + e.bytes;
    console.log(`|   (run 1 by category: ${Object.entries(cats).map(([k, v]) => `${k} ${Math.round(v / 1024)}`).join(', ')})`);
  }
  if (d.tap) {
    for (const k of kinds) {
      const t = d.runs.map((r) => r[k]?.tapInfo).filter(Boolean);
      const tapToCard = d.runs.map((r) => (r[k]?.tapInfo?.at && r[k].marks.cardShown ? r[k].marks.cardShown - r[k].tapInfo.at : null));
      const clicks = d.runs.map((r) => r[k]?.events?.filter((e) => e.name === 'click').at(-1));
      console.log(`| ${k}: route tap at | ${fmt(t.map((x) => x.at))} | card at ${fmt(d.runs.map((r) => r[k]?.marks.cardShown))} | tap→card ${fmt(tapToCard)} | click input delay ${fmt(clicks.map((c) => c?.delay), 'n')} ms, handler ${fmt(clicks.map((c) => c?.proc), 'n')} ms | dialog "later" tapped at ${fmt(t.map((x) => x.dismissed))} |`);
      const loc = d.runs.map((r) => r[k]?.locate).filter(Boolean);
      if (loc.length) console.log(`| ${k}: locate → asked ${fmt(loc.map((l) => l.asked), 'n')} ms, fix ${fmt(loc.map((l) => l.fix), 'n')} ms, camera there ${fmt(loc.map((l) => l.camera), 'n')} ms |`);
    }
  }
  const up = d.runs.flatMap((r) => Object.values(r).flatMap((v) => v.requests.filter((e) => e.fetchedUpstream)));
  if (up.length) console.log(`! ${up.length} files fetched upstream during timed runs`);
  const errs = d.runs.flatMap((r) => Object.values(r).flatMap((v) => v.errors));
  if (errs.length) console.log(`! errors: ${[...new Set(errs)].slice(0, 3).join(' / ')}`);
}
