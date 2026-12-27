// Simplifies an area's outline for the map: Douglas-Peucker on each ring, in metres, then the
// coordinates rounded, then a check that no edge crosses another. When the result is not a valid
// polygon the tolerance halves and it tries again, down to the rounding alone. Plain JS, so the
// build adds no npm dependency (mapshaper, turf).

/** Metres per degree of latitude, and of longitude at the equator. */
const M_PER_DEG_LAT = 110_574;
const M_PER_DEG_LNG = 111_320;
/** Below this tolerance, Douglas-Peucker is skipped and only the rounding is left. */
const SMALLEST_TOLERANCE_M = 0.5;

/** The indexes Douglas-Peucker keeps of an open run of points in metres, ends included. */
function keptIndexes(points, toleranceM) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    const [ax, ay] = points[first];
    const [bx, by] = points[last];
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    let farthest = -1;
    let farthestDistance = toleranceM;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i];
      const t =
        lengthSquared === 0
          ? 0
          : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
      const distance = Math.hypot(px - ax - t * dx, py - ay - t * dy);
      if (distance > farthestDistance) [farthest, farthestDistance] = [i, distance];
    }
    if (farthest === -1) continue;
    keep[farthest] = 1;
    stack.push([first, farthest], [farthest, last]);
  }
  return keep;
}

/**
 * One closed ring, simplified and rounded: closed again, no repeated points, or null when it
 * collapses below a triangle. The ring is split at its far point so both halves keep a corner.
 */
export function simplifyRing(ring, toleranceM, decimals) {
  const cosLat = Math.cos((ring[0][1] * Math.PI) / 180);
  const points = ring.map(([lng, lat]) => [lng * M_PER_DEG_LNG * cosLat, lat * M_PER_DEG_LAT]);
  let kept = new Uint8Array(ring.length).fill(1);
  if (toleranceM >= SMALLEST_TOLERANCE_M && ring.length > 4) {
    const far = points.reduce(
      (best, p, i) =>
        Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > best.distance
          ? { i, distance: Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) }
          : best,
      { i: 0, distance: -1 },
    ).i;
    const head = keptIndexes(points.slice(0, far + 1), toleranceM);
    const tail = keptIndexes(points.slice(far), toleranceM);
    kept = new Uint8Array(ring.length);
    head.forEach((k, i) => (kept[i] ||= k));
    tail.forEach((k, i) => (kept[far + i] ||= k));
  }
  const scale = 10 ** decimals;
  const out = [];
  ring.forEach(([lng, lat], i) => {
    if (!kept[i]) return;
    const point = [Math.round(lng * scale) / scale, Math.round(lat * scale) / scale];
    const previous = out[out.length - 1];
    if (!previous || previous[0] !== point[0] || previous[1] !== point[1]) out.push(point);
  });
  const [first, last] = [out[0], out[out.length - 1]];
  if (first[0] !== last[0] || first[1] !== last[1]) out.push([...first]);
  return out.length >= 4 ? out : null;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const isOnSegment = (p, a, b) =>
  Math.min(a[0], b[0]) <= p[0] &&
  p[0] <= Math.max(a[0], b[0]) &&
  Math.min(a[1], b[1]) <= p[1] &&
  p[1] <= Math.max(a[1], b[1]);

/** Whether segments ab and cd cross or touch. */
function segmentsMeet(a, b, c, d) {
  const [d1, d2, d3, d4] = [cross(c, d, a), cross(c, d, b), cross(a, b, c), cross(a, b, d)];
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return (
    (d1 === 0 && isOnSegment(a, c, d)) ||
    (d2 === 0 && isOnSegment(b, c, d)) ||
    (d3 === 0 && isOnSegment(c, a, b)) ||
    (d4 === 0 && isOnSegment(d, a, b))
  );
}

/**
 * Whether any two edges of a MultiPolygon's rings cross or touch, other than neighbours in one
 * ring at their shared corner. Edges are swept by longitude, so only overlapping ones are tested.
 */
export function hasCrossingEdges(polygons) {
  const edges = [];
  polygons.forEach((polygon, p) =>
    polygon.forEach((ring, r) => {
      for (let i = 0; i + 1 < ring.length; i++) {
        const [a, b] = [ring[i], ring[i + 1]];
        const [west, east] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
        edges.push({ a, b, west, east, ring: `${p}:${r}`, i, n: ring.length - 1 });
      }
    }),
  );
  edges.sort((e, f) => e.west - f.west);
  for (let x = 0; x < edges.length; x++) {
    const e = edges[x];
    for (let y = x + 1; y < edges.length && edges[y].west <= e.east; y++) {
      const f = edges[y];
      const gap = Math.abs(e.i - f.i);
      if (e.ring === f.ring && (gap === 1 || gap === e.n - 1)) continue;
      if (segmentsMeet(e.a, e.b, f.a, f.b)) return true;
    }
  }
  return false;
}

/** A MultiPolygon simplified, with the tolerance it took; rings that collapse are dropped. */
export function simplifyMultiPolygon(polygons, toleranceM, decimals) {
  for (let tolerance = toleranceM; ; tolerance /= 2) {
    const usable = tolerance >= SMALLEST_TOLERANCE_M ? tolerance : 0;
    const simplified = polygons
      .map((polygon) => {
        const [outer, ...holes] = polygon.map((ring) => simplifyRing(ring, usable, decimals));
        return outer ? [outer, ...holes.filter(Boolean)] : null;
      })
      .filter(Boolean);
    if (usable === 0 || (simplified.length > 0 && !hasCrossingEdges(simplified))) {
      return { coordinates: simplified, toleranceM: usable };
    }
  }
}
