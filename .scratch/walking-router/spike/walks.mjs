// Spike only: asks a running osrm-routed for each walk in walks.json and measures it: its length,
// how far each end had to move to reach a way, how long the answer took, and how much of the walk
// runs within 3 m of a trunk road's line (the trunk lines osmium cut from the same extract). Keeps
// the OpenStreetMap nodes each walk passes, for crossings.mjs.
// Usage: node walks.mjs <base url> <walks.json> <trunk.geojsonseq> <label> <exclude: yes|no> <out.jsonl>
// Prints one markdown table row per walk.
import { appendFileSync, readFileSync } from 'node:fs';

const [base, walksFile, trunkFile, label, exclude, out] = process.argv.slice(2);
const walks = JSON.parse(readFileSync(walksFile, 'utf8'));

const M_PER_DEG_LAT = 110_600;
const M_PER_DEG_LNG = 107_500; // at about 14.6° N
const NEAR_TRUNK_M = 3;
const SAMPLE_M = 2;
const CELL_DEG = 0.001;

/** Every trunk segment, by the grid cells it touches. */
const cells = new Map();
for (const line of readFileSync(trunkFile, 'utf8').split('\n')) {
  const text = line.replace(/^\x1e/, '').trim();
  if (!text) continue;
  const { geometry } = JSON.parse(text);
  const parts =
    geometry.type === 'LineString'
      ? [geometry.coordinates]
      : geometry.type === 'MultiLineString'
        ? geometry.coordinates
        : [];
  for (const coordinates of parts) {
    for (let i = 1; i < coordinates.length; i++) {
      const segment = [coordinates[i - 1], coordinates[i]];
      const [west, east] = [segment[0][0], segment[1][0]].sort((a, b) => a - b);
      const [south, north] = [segment[0][1], segment[1][1]].sort((a, b) => a - b);
      for (let x = Math.floor(west / CELL_DEG); x <= Math.floor(east / CELL_DEG); x++) {
        for (let y = Math.floor(south / CELL_DEG); y <= Math.floor(north / CELL_DEG); y++) {
          const key = `${x}/${y}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(segment);
        }
      }
    }
  }
}

function metresToSegment(point, [a, b]) {
  const toPlane = ([lng, lat]) => [(lng - point[0]) * M_PER_DEG_LNG, (lat - point[1]) * M_PER_DEG_LAT];
  const [ax, ay] = toPlane(a);
  const [bx, by] = toPlane(b);
  const dx = bx - ax;
  const dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function isNearTrunk(point) {
  const x = Math.floor(point[0] / CELL_DEG);
  const y = Math.floor(point[1] / CELL_DEG);
  for (let i = x - 1; i <= x + 1; i++) {
    for (let j = y - 1; j <= y + 1; j++) {
      for (const segment of cells.get(`${i}/${j}`) ?? []) {
        if (metresToSegment(point, segment) <= NEAR_TRUNK_M) return true;
      }
    }
  }
  return false;
}

/** Metres of the line within 3 m of a trunk road, in all and in the longest unbroken stretch. */
function nearTrunk(coordinates) {
  let total = 0;
  let run = 0;
  let longest = 0;
  for (let i = 1; i < coordinates.length; i++) {
    const [a, b] = [coordinates[i - 1], coordinates[i]];
    const length = Math.hypot((b[0] - a[0]) * M_PER_DEG_LNG, (b[1] - a[1]) * M_PER_DEG_LAT);
    const steps = Math.max(1, Math.ceil(length / SAMPLE_M));
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (isNearTrunk(point)) {
        total += length / steps;
        run += length / steps;
        longest = Math.max(longest, run);
      } else {
        run = 0;
      }
    }
  }
  return { total: Math.round(total), longest: Math.round(longest) };
}

const straight = ([a, b]) =>
  Math.round(Math.hypot((b[0] - a[0]) * M_PER_DEG_LNG, (b[1] - a[1]) * M_PER_DEG_LAT));

for (const walk of walks) {
  const ends = `${walk.from.join(',')};${walk.to.join(',')}`;
  const query = `overview=full&geometries=geojson&annotations=nodes&radiuses=150;150${exclude === 'yes' ? '&exclude=trunk' : ''}`;
  const url = `${base}/route/v1/foot/${ends}?${query}`;
  const times = [];
  let answer;
  for (let i = 0; i < 5; i++) {
    const started = performance.now();
    const response = await fetch(url);
    answer = await response.json();
    times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  const route = answer.routes?.[0];
  const row = {
    label,
    id: walk.id,
    code: answer.code,
    straightMetres: straight([walk.from, walk.to]),
    metres: route ? Math.round(route.distance) : null,
    snapMetres: (answer.waypoints ?? []).map((waypoint) => Math.round(waypoint.distance)),
    snapNames: (answer.waypoints ?? []).map((waypoint) => waypoint.name || '-'),
    medianMs: Math.round(times[2] * 10) / 10,
    nearTrunk: route ? nearTrunk(route.geometry.coordinates) : null,
    points: route ? route.geometry.coordinates.length : 0,
    seconds: route ? Math.round(route.duration) : null,
    // The OpenStreetMap nodes the walk passes, for crossings.mjs.
    nodes: route ? route.legs.flatMap((leg) => leg.annotation?.nodes ?? []).filter((node, i, all) => node !== all[i - 1]) : [],
    note: walk.note,
  };
  appendFileSync(out, `${JSON.stringify(row)}\n`);
  const trunk = row.nearTrunk ? `${row.nearTrunk.total} / ${row.nearTrunk.longest}` : '-';
  console.log(
    `| ${label} | ${walk.id} | ${row.code} | ${row.straightMetres} | ${row.metres ?? '-'} | ${row.snapMetres.join(' / ')} | ${row.snapNames.join(' / ')} | ${trunk} | ${row.medianMs} |`,
  );
}
