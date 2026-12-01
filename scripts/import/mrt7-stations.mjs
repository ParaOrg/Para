// MRT-7's stations as hintuans, made the way the rail import made LRT-1's, LRT-2's and MRT-3's
// (2026-10-02): a box over each station from its outline on OpenStreetMap (station-box.mjs), named
// "<line> <name> Station", its informal name what people say, the sign's name an alias where they
// differ. The owner's decisions of 2026-11-29 (.scratch/mrt-7-stations/checklist.md): stations
// only, no MRT-7 route while the line is not running, and no `line` on the boxes (stop_line_named
// allows only the running lines), so they are plain hintuans that the road routes passing them
// list as stops (ADR 0010, ADR 0013). Each box at most MAX_CENTRED_M across.
//
// Station outlines and track © OpenStreetMap contributors, ODbL 1.0
// (https://www.openstreetmap.org/copyright), read from api.openstreetmap.org. The links come from
// the published tables, read as the publish reads them (publishable key, published rows only,
// nothing written), worked out with the studio's own save rule (relink.mjs's planRelink).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/import/mrt7-stations.mjs
//                                    dry run: reads, prints the boxes, links and clashes, writes nothing
//   ... scripts/import/mrt7-stations.mjs --write
//                                    also writes supabase/apply/20261201120000_mrt7_stations_*.sql
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ringCentroid } from '../../src/features/routes/geo/box-centre.ts';
import {
  pointInRing,
  polygonToRing,
  ringToPolygon,
  segmentsIntersect,
} from '../../src/features/routes/geo/ring.ts';
import { placeKey } from '../../src/features/routes/model/places.ts';
import { isLineMode } from '../../src/features/routes/model/routes.ts';
import { haversine, roundLngLat } from '../../src/shared/utils/geo.ts';
import { checkMapData } from '../checks/check-map-data.mjs';
import { assembleMap } from '../publish/assemble.mjs';
import { databaseConfig, databaseReader } from '../publish/read-database.mjs';
import { planRelink } from '../relink/relink.mjs';
import { NEAR_M, mrt7Sql } from './mrt7-stations-sql.mjs';
import { reachM, stationBox } from './station-box.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = '20261201120000_mrt7_stations';
const OSM_API = 'https://api.openstreetmap.org/api/0.6';

/** The line's two route relations on OpenStreetMap: the track each box is laid along. */
const TRACK = ['relation/9140121', 'relation/9327431'];

/**
 * The stations, north to south, each by its outline on OpenStreetMap (the station building, named
 * as the sign) and, where people say it differently, its informal name (the checklist).
 * San Jose del Monte and Tala are not here: on 2026-12-01 OpenStreetMap has neither (no station,
 * building or stop of either name; the track ends at buffer stops near 14.7706, 121.0788).
 */
export const STATIONS = [
  { sign: 'Sacred Heart', osm: 'relation/21066683' },
  // Not "Quirino": that is LRT-1's Quirino station in Malate.
  { sign: 'Quirino', osm: 'way/1376146823', informal: 'Quirino Highway' },
  { sign: 'Mindanao Avenue', osm: 'way/1469984721' },
  { sign: 'Regalado Avenue', osm: 'way/910654579', informal: 'Regalado' },
  { sign: 'Doña Carmen', osm: 'way/910654580' },
  { sign: 'Manggahan', osm: 'way/799600846' },
  { sign: 'Batasan', osm: 'way/901908936' },
  { sign: 'Don Antonio', osm: 'way/26202828' },
  { sign: 'Tandang Sora', osm: 'way/670398505' },
  // Its outline is only the platform, in the middle of Commonwealth: the box reaches across to the
  // road on each side, past MAX_CENTRED_M, so the routes there pass it (the owner, 2026-12-01).
  { sign: 'University Avenue', osm: 'way/529409684', toRoads: true },
  // The place the Quezon City Hall NHA Interchange terminal carries, as the owner wants.
  { sign: 'Quezon Memorial Circle', osm: 'way/547151163', informal: 'Quezon City Hall' },
  // MRT-7's own platform by the North Triangle Common Station, some 330 m north of MRT-3's box.
  { sign: 'North Avenue', osm: 'way/910344270' },
];

/** A fixed id for a station, from its outline's OpenStreetMap id: a second run makes the same rows. */
export function stationId(osm) {
  const h = createHash('sha1').update(`para/mrt7-stations/${osm}`).digest('hex');
  const variant = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The hintuan row for a station and its box, as the rail import wrote one, less the line. */
export function stationRow(station, ring, date) {
  const informal = station.informal ?? station.sign;
  return {
    id: stationId(station.osm),
    name: `MRT-7 ${station.sign} Station`,
    informal,
    aliases: informal === station.sign ? [] : [station.sign],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: roundLngLat(ringCentroid(ring)) },
    area: ringToPolygon(ring),
    note: `OpenStreetMap ${station.osm}, ${date}`,
    line: null,
  };
}

/** An element and what it is made of, as OpenStreetMap's API gives it. */
async function fetchOsm(ref) {
  const res = await fetch(`${OSM_API}/${ref}/full.json`, {
    headers: { 'User-Agent': 'Para MRT-7 stations import' },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${ref}: HTTP ${res.status} from OpenStreetMap`);
  const { elements } = await res.json();
  const byKey = new Map(elements.map((e) => [`${e.type}/${e.id}`, e]));
  const coords = (way) => way.nodes.map((id) => byKey.get(`node/${id}`)).map((n) => [n.lon, n.lat]);
  return { element: byKey.get(ref), byKey, coords };
}

/** A station's outline points: the way's, or a multipolygon's outer ways'. Checks its name. */
async function outlineOf(station) {
  const { element, byKey, coords } = await fetchOsm(station.osm);
  if (element?.tags?.name !== station.sign)
    throw new Error(`${station.osm} is "${element?.tags?.name}" now, not "${station.sign}"`);
  if (element.type === 'way') return coords(element);
  return element.members
    .filter((m) => m.type === 'way' && m.role === 'outer')
    .flatMap((m) => coords(byKey.get(`way/${m.ref}`)));
}

/** The track: every railway way of the line's route relations. */
async function trackOf() {
  const lines = [];
  for (const ref of TRACK) {
    const { element, byKey, coords } = await fetchOsm(ref);
    for (const m of element.members.filter((m) => m.type === 'way'))
      if (byKey.get(`way/${m.ref}`)?.tags?.railway) lines.push(coords(byKey.get(`way/${m.ref}`)));
  }
  return lines;
}

/** Do two rings touch, overlap or hold one another? */
function ringsMeet(a, b) {
  if (a.some((p) => pointInRing(p, b)) || b.some((p) => pointInRing(p, a))) return true;
  return a.some((p, i) =>
    b.some((q, j) => segmentsIntersect(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length])),
  );
}

/** What a new box meets on the map: hotspots it overlaps or stands within `nearM` of, and its place. */
export function clashesOf(row, hotspotRows, nearM = NEAR_M) {
  const ring = polygonToRing(row.area);
  const near = hotspotRows.filter(
    (s) =>
      ringsMeet(ring, polygonToRing(s.area)) ||
      haversine(row.point.coordinates, s.point.coordinates) < nearM,
  );
  const sameName = hotspotRows.filter((s) => s.name.toLowerCase() === row.name.toLowerCase());
  const place = hotspotRows.filter((s) => placeKey(s) === placeKey(row));
  return { near, sameName, place };
}

/** Each direction's travel, for the files and the printout: "jeepney Philcoa → Novaliches". */
function directionLabels({ directionRows, hotspotRows }) {
  const label = new Map(hotspotRows.map((s) => [s.id, s.informal || s.name]));
  return new Map(
    directionRows.map((v) => {
      const [head, tail] = [label.get(v.route?.head_stop_id), label.get(v.route?.tail_stop_id)];
      const [from, to] = v.reversed ? [tail, head] : [head, tail];
      return [v.id, `${v.route?.mode} ${from ?? '?'} → ${to ?? '?'}`];
    }),
  );
}

/**
 * When each direction was last saved, by id: the apply checks no line was redrawn since the plan.
 * Its line, not its route's revision, which every link written elsewhere bumps (the beside relink).
 */
async function directionsSavedAt({ url, key }) {
  const res = await fetch(`${url}/rest/v1/route_variant?select=id,updated_at&order=id.asc`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`route_variant: HTTP ${res.status} ${await res.text()}`);
  return new Map((await res.json()).map((v) => [v.id, v.updated_at]));
}

/** What the publish's own check says of the map with these rows (the rail import ran it too). */
function mapCheck({ directionRows, hotspotRows, linkRows }, date) {
  const { variants, stops, links } = assembleMap(directionRows, hotspotRows, linkRows);
  const { problems, warnings } = checkMapData({
    schema: 1,
    published_at: date,
    variants,
    stops,
    links,
  });
  return [...problems.map((p) => `problem: ${p}`), ...warnings.map((w) => `warning: ${w}`)];
}

async function main() {
  const date = new Date().toISOString().slice(0, 10);
  const config = databaseConfig(ROOT);
  if (!config) throw new Error('No database address or publishable key (.env.production).');
  const rows = await databaseReader(config).tables();
  // The road routes' lines, for a box that reaches across to the roads.
  const roads = rows.directionRows
    .filter((v) => v.route && !isLineMode(v.route.mode) && v.shape?.coordinates?.length > 1)
    .map((v) => v.shape.coordinates);
  const track = await trackOf();
  const built = [];
  for (const station of STATIONS) {
    const box = stationBox(await outlineOf(station), track, station.toRoads ? roads : null);
    if (!box) throw new Error(`${station.osm}: no outline or no track near it`);
    if (station.toRoads && !box.toRoads) throw new Error(`${station.osm}: no road on each side`);
    built.push({ station, box, row: stationRow(station, box.ring, date) });
  }
  const ours = new Set(built.map((b) => b.row.id));
  const before = planRelink(rows, () => false);
  const withBoxes = { ...rows, hotspotRows: [...rows.hotspotRows, ...built.map((b) => b.row)] };
  const { add, other } = planRelink(withBoxes, (stop) => ours.has(stop.id));
  const labels = directionLabels(withBoxes);
  for (const { station, box, row } of built) {
    const links = add.filter((a) => a.stopId === row.id);
    const { near, sameName, place } = clashesOf(row, rows.hotspotRows);
    console.log(
      `${row.name} (${station.osm}): station ${box.station.along.toFixed(0)} × ${box.station.across.toFixed(0)} m → ` +
        `box ${box.sides.along.toFixed(0)} × ${box.sides.across.toFixed(0)} m, ${reachM(box.ring).toFixed(0)} m across; ` +
        `"${row.informal}"${place.length ? `, joins ${place.map((s) => s.name).join(', ')}` : ''}; ${links.length} link(s)`,
    );
    for (const a of links) console.log(`    + ${labels.get(a.variantId)} @${a.sequence}`);
    for (const s of near) console.log(`    ! near ${s.name}`);
    for (const s of sameName) console.log(`    ! ${s.name} already has this name`);
  }
  const added = other.filter((o) => !before.other.includes(o));
  console.log(
    `\n${built.length} box(es), ${add.length} link(s) on ${new Set(add.map((a) => a.variantId)).size} direction(s).`,
  );
  const linkRows = add.map((a) => ({
    route_variant_id: a.variantId,
    stop_id: a.stopId,
    stop_sequence: a.sequence,
  }));
  const was = new Set(mapCheck(rows, date));
  const now = mapCheck({ ...withBoxes, linkRows: [...rows.linkRows, ...linkRows] }, date);
  const fresh = now.filter((m) => !was.has(m));
  console.log(
    fresh.length
      ? `The map-data check, new:\n  ${fresh.join('\n  ')}`
      : 'The map-data check: nothing new.',
  );
  if (added.length)
    console.log(`The boxes change links not theirs to add:\n  ${added.join('\n  ')}`);
  if (!process.argv.includes('--write')) return;
  const savedAt = await directionsSavedAt(config);
  const sql = mrt7Sql({
    boxes: built.map((b) => b.row),
    links: add.map((a) => ({
      ...a,
      label: labels.get(a.variantId),
      savedAt: savedAt.get(a.variantId),
    })),
    date,
  });
  for (const [part, text] of Object.entries(sql))
    writeFileSync(join(ROOT, 'supabase', 'apply', `${FILE}_${part}.sql`), text);
  console.log(`\nWrote supabase/apply/${FILE}_{check,apply,revert}.sql`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
