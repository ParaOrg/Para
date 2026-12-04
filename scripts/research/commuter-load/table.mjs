import { readFileSync } from 'node:fs';
const med = (xs) => { const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const f = (v) => (v == null ? '—' : (v / 1000).toFixed(1));
const cells = process.argv.slice(2);
const cols = ['fcp', 'appRendered', 'dataIn', 'styleLoaded', 'routesDrawn', 'hotspotsDrawn', 'basemapDrawn', 'firstIdle'];
console.log('| Case | First paint | App running | Route index in | Style in | Routes drawn | Hotspots drawn | Streets + labels drawn | Map idle | Page quiet | Blocked time (TBT) | Longest task | Downloaded |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const c of cells) {
  const d = JSON.parse(readFileSync(`results/${c}.json`, 'utf8'));
  for (const k of Object.keys(d.runs[0])) {
    const vs = d.runs.map((r) => r[k]);
    const row = cols.map((m) => f(med(vs.map((v) => v.marks[m]))));
    const tbt = med(vs.map((v) => v.longTasks.filter((t) => t.start < v.settledAt).reduce((s, t) => s + Math.max(0, t.dur - 50), 0)));
    const lt = med(vs.map((v) => Math.max(0, ...v.longTasks.map((t) => t.dur))));
    const kb = med(vs.map((v) => v.requests.reduce((s, e) => s + e.bytes, 0) + (v.sw ? v.sw.requests.reduce((s, e) => s + e.bytes, 0) : 0)));
    console.log(`| ${c.replace('pixel7', 'Android').replace('iphone13', 'iPhone')} ${k} | ${row.join(' | ')} | ${f(med(vs.map((v) => v.settledAt)))} | ${(tbt / 1000).toFixed(1)} s | ${Math.round(lt)} ms | ${Math.round(kb / 1024)} kB |`);
  }
}
