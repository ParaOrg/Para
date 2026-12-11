// The plane geometry the area build needs, on GeoJSON [lng, lat] rings: bounding boxes, a point
// inside a polygon, and containment. Plain JS on purpose: no npm dependency (scripts/areas/README.md).

/** [west, south, east, north] of every position in a nested coordinate list. */
export function bboxOf(coordinates) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (c) => {
    if (typeof c[0] !== 'number') return c.forEach(walk);
    box[0] = Math.min(box[0], c[0]);
    box[1] = Math.min(box[1], c[1]);
    box[2] = Math.max(box[2], c[0]);
    box[3] = Math.max(box[3], c[1]);
  };
  walk(coordinates);
  return box;
}

/** Whether [lng, lat] is inside a ring, by ray casting (a point on the edge may go either way). */
export function isInRing([x, y], ring) {
  let isInside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) isInside = !isInside;
  }
  return isInside;
}

/** Whether [lng, lat] is inside a polygon: in its outer ring and in none of its holes. */
export function isInPolygon(point, [outer, ...holes]) {
  return isInRing(point, outer) && !holes.some((hole) => isInRing(point, hole));
}

/** Whether [lng, lat] is inside any polygon of a MultiPolygon's coordinates. */
export function isInMultiPolygon(point, polygons) {
  return polygons.some((polygon) => isInPolygon(point, polygon));
}

/** A ring's area in square degrees, unsigned: enough to rank the pieces of one area. */
export function ringArea(ring) {
  let twice = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    twice += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(twice) / 2;
}

/** Where horizontal line `y` crosses a polygon's rings, as sorted longitudes. */
function crossingsAt(polygon, y) {
  const xs = [];
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
    }
  }
  return xs.sort((a, b) => a - b);
}

/** How many latitudes across a piece the label point is looked for on. */
const LABEL_SCANLINES = 9;

/**
 * A point surely inside one polygon, for a label or a pin: the middle of the widest stretch
 * inside it, along a few lines of latitude. A centroid can fall outside a crescent-shaped
 * barangay; this cannot.
 */
export function labelPointOf(polygon) {
  const [, south, , north] = bboxOf(polygon[0]);
  let best = null;
  for (let k = 1; k <= LABEL_SCANLINES; k++) {
    const y = south + ((north - south) * k) / (LABEL_SCANLINES + 1);
    const xs = crossingsAt(polygon, y);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const width = xs[i + 1] - xs[i];
      if (!best || width > best.width) best = { width, point: [(xs[i] + xs[i + 1]) / 2, y] };
    }
  }
  return best ? best.point : polygon[0][0];
}

/**
 * The label point of an area's largest piece that `isWanted` accepts, or null. Cavite City's
 * largest piece is Corregidor, outside the panning box; its label belongs on the peninsula.
 */
export function wantedLabelPointOf(polygons, isWanted) {
  const byArea = [...polygons].sort((a, b) => ringArea(b[0]) - ringArea(a[0]));
  for (const polygon of byArea) {
    const point = labelPointOf(polygon);
    if (isWanted(point)) return point;
  }
  return null;
}
