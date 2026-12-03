// A station's hintuan box, from its outline on OpenStreetMap: the rail import's shape (LRT-1, LRT-2
// and MRT-3), a rectangle over the station laid along its track, at least 20 m wide,
// here cut down to the size the studio centres a tap in (MAX_CENTRED_M) so a Snap tap on it lands
// in its middle. Pure: the outline and the track in, the box out. mrt7-stations.mjs uses it.
import { MAX_CENTRED_M } from '../../src/features/studio/drawing/tap-point.ts';
import { M_PER_DEG } from '../../src/shared/utils/geo.ts';
import { roundLngLat } from '../../src/shared/utils/line-precision.ts';

/** The rail import's narrowest box, in metres across the track: a platform's own width. */
export const MIN_WIDTH_M = 20;

/**
 * How far the box may reach, measured as the studio measures it (the longer side of its bounding
 * box): MAX_CENTRED_M, less a metre so rounding the corners to six decimals cannot tip it over.
 */
export const MAX_ACROSS_M = MAX_CENTRED_M - 1;

/** Metres east and north of an origin, and back: flat at a station's scale, as ring.ts reasons. */
function plane([lng0, lat0]) {
  const k = Math.cos((lat0 * Math.PI) / 180) * M_PER_DEG;
  return {
    toXY: ([lng, lat]) => [(lng - lng0) * k, (lat - lat0) * M_PER_DEG],
    toLngLat: ([x, y]) => [lng0 + x / k, lat0 + y / M_PER_DEG],
  };
}

/** The direction of the track where it runs nearest `p`, in radians from east; null with no track. */
function bearingNear(p, track) {
  let best = null;
  for (const line of track)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
      const d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
      if (!best || d < best.d) best = { d, angle: Math.atan2(dy, dx) };
    }
  return best?.angle ?? null;
}

/** How far a box `along` by `across` metres, turned `angle` from east, reaches east or north. */
function reach(along, across, angle) {
  const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  return Math.max(along * c + across * s, along * s + across * c);
}

/**
 * The sides of the box: the station's own along the track and across it (at least MIN_WIDTH_M),
 * cut so it reaches at most `max` metres. The length along the track goes first, down to the
 * width; past that the box is a square that fits.
 */
export function boxSides(stationAlong, stationAcross, angle, max = MAX_ACROSS_M) {
  const across = Math.max(stationAcross, MIN_WIDTH_M);
  if (reach(stationAlong, across, angle) <= max) return { along: stationAlong, across };
  const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  // The longest `along` that fits with this width, from whichever of east and north binds.
  const along = Math.min(
    c > 0 ? (max - across * s) / c : Infinity,
    s > 0 ? (max - across * c) / s : Infinity,
  );
  if (along >= across) return { along, across };
  const side = max / (c + s);
  return { along: side, across: side };
}

/**
 * The box over a station: its outline's extent along the track nearest it and across, centred on
 * that extent, with the sides boxSides gives. `outline` is the station's outline points as
 * [lng, lat], `track` the line's track as [lng, lat] lines. Four corners, not closed, rounded to
 * six decimals as the studio saves them; null when there is no outline or no track.
 *
 * With `roads` (road lines as [lng, lat] lines), the box is instead MIN_WIDTH_M along the track and
 * reaches across it to the nearest road on each side, so a road line meets its edge: for a station
 * whose outline is only its platform in the middle of a wide road (University Avenue). Such a box
 * may reach past MAX_ACROSS_M. One without a road on each side between ROAD_NEAR_M and
 * ROAD_REACH_M is made as without `roads`: a road nearer than that is a cross street, which would
 * make a sliver.
 */
export function stationBox(outline, track, roads = null) {
  if (outline.length < 2) return null;
  const origin = [
    outline.reduce((sum, p) => sum + p[0], 0) / outline.length,
    outline.reduce((sum, p) => sum + p[1], 0) / outline.length,
  ];
  const { toXY, toLngLat } = plane(origin);
  const angle = bearingNear(
    [0, 0],
    track.map((line) => line.map(toXY)),
  );
  if (angle === null) return null;
  const u = [Math.cos(angle), Math.sin(angle)];
  const v = [-u[1], u[0]];
  const along = outline.map(toXY).map(([x, y]) => x * u[0] + y * u[1]);
  const across = outline.map(toXY).map(([x, y]) => x * v[0] + y * v[1]);
  const [a0, a1, c0, c1] = [
    Math.min(...along),
    Math.max(...along),
    Math.min(...across),
    Math.max(...across),
  ];
  const [mu, mv] = [(a0 + a1) / 2, (c0 + c1) / 2];
  const toRoads =
    roads &&
    roadsEitherSide(
      roads.map((line) => line.map(toXY)),
      u,
      v,
      [mu, mv],
      MIN_WIDTH_M,
    );
  const sides = toRoads
    ? { along: MIN_WIDTH_M, across: toRoads.left + toRoads.right }
    : boxSides(a1 - a0, c1 - c0, angle);
  // Across the track, from the middle: to each road, or half the width either way.
  const [vLo, vHi] = toRoads
    ? [mv - toRoads.right, mv + toRoads.left]
    : [mv - sides.across / 2, mv + sides.across / 2];
  const corner = (su, high) => {
    const [du, dv] = [mu + (su * sides.along) / 2, high ? vHi : vLo];
    return roundLngLat(toLngLat([du * u[0] + dv * v[0], du * u[1] + dv * v[1]]));
  };
  return {
    ring: [corner(-1, false), corner(1, false), corner(1, true), corner(-1, true)],
    station: { along: a1 - a0, across: c1 - c0 },
    sides,
    toRoads: Boolean(toRoads),
  };
}

/**
 * How far either way across the track a box may reach for the roads (stationBox's `roads`), in
 * metres from the station's middle: past it, a road is another street.
 */
export const ROAD_REACH_M = 50;

/** The least a box reaching for the roads may reach either side of the station's middle, in metres. */
export const ROAD_NEAR_M = 10;

/**
 * How far the nearest road runs from the station's middle on each side of the track, within the
 * box's length (`along`), measured across the track every metre of each road line. `roads` are in
 * the station's metres; `u` and `v` the track's direction and its left; `mu`, `mv` the middle.
 * Null unless the nearest road on each side is between ROAD_NEAR_M and ROAD_REACH_M off.
 */
function roadsEitherSide(roads, u, v, [mu, mv], along) {
  let [left, right] = [Infinity, Infinity];
  for (const line of roads)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k <= steps; k++) {
        const [x, y] = [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
        if (Math.abs(x * u[0] + y * u[1] - mu) > along / 2) continue;
        const off = x * v[0] + y * v[1] - mv;
        if (off >= 0) left = Math.min(left, off);
        else right = Math.min(right, -off);
      }
    }
  const fits = (m) => m >= ROAD_NEAR_M && m <= ROAD_REACH_M;
  return fits(left) && fits(right) ? { left, right } : null;
}

/** How far a ring reaches, as the studio measures it (tap-point.ts): its bounding box's longer side. */
export function reachM(ring) {
  const lngs = ring.map((p) => p[0]);
  const lats = ring.map((p) => p[1]);
  const [w, e, s, n] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
  const lngScale = Math.cos((((s + n) / 2) * Math.PI) / 180);
  return Math.max((e - w) * lngScale, n - s) * M_PER_DEG;
}
