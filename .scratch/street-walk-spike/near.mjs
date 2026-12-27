// Lists the named ways near a point: node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs .scratch/street-walk-spike/near.mjs <tiles dir> lng lat [radius m]
import { readTiles } from './tiles.mjs';
import { pointToSegmentM } from '../../src/shared/utils/geo.ts';
const [, , dir, lng, lat, r = '80'] = process.argv;
const p = [Number(lng), Number(lat)];
const { ways, names } = readTiles(dir);
const near = new Map();
for (const w of [...names, ...ways]) {
  let best = Infinity;
  for (const line of w.lines) for (let i = 1; i < line.length; i++) best = Math.min(best, pointToSegmentM(p, line[i - 1], line[i]));
  if (best > Number(r)) continue;
  const k = `${w.properties.name ?? '(no name)'} ${w.properties.class}/${w.properties.subclass ?? ''} ${w.properties.brunnel ?? ''}${w.properties.layer ?? ''}`;
  near.set(k, Math.min(near.get(k) ?? Infinity, best));
}
for (const [k, d] of [...near].sort((a, b) => a[1] - b[1])) console.log(Math.round(d), k);
