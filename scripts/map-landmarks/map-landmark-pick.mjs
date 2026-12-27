// Which of OpenStreetMap's big places the map names at city zoom (z11 to z13), and from which
// zoom: the airport and its terminals, the malls, universities, hospitals and big parks, as Apple
// Maps names them. A place is picked by its size and by whether
// Wikidata knows it, with a short hand-kept list for the famous ones OSM maps too small (SM City
// North EDSA is one 3.7 ha building there). Pure: map-landmarks.mjs reads the extract's features
// and writes the file (map-landmark-list.mjs, map-landmark-file.mjs).
/** The kinds, in the file's order; the airport's terminals are a kind of their own. */
export const MAP_LANDMARK_KINDS = [
  'airport',
  'airport-terminal',
  'mall',
  'university',
  'hospital',
  'park',
];

/** What osmium takes from the extract (build.sh). */
export const MAP_LANDMARK_FILTER = [
  'nwr/shop=mall',
  'nwr/amenity=university,college,hospital',
  'nwr/leisure=park',
  'nwr/aeroway=aerodrome,terminal',
];

/**
 * A kind's area floors, in hectares, for each zoom it may first show at: z11 asks Wikidata to
 * know it too, and z13 takes a smaller one Wikidata knows. Measured over the panning box: about
 * 6 landmarks a phone screen at z11, 10 at z12 and 12 at z13.
 */
export const AREA_RULES = {
  mall: { z11: 10, z12: 5, z13: 3, known13: 1.5 },
  university: { z11: 20, z12: 5, z13: 3, known13: 1.5 },
  hospital: { z11: 10, z12: 3, z13: 1.5, known13: 1 },
  park: { z11: 15, z12: 5, z13: 3, known13: 1.5 },
};
/** A college counts as a university only this big, and known to Wikidata. */
export const COLLEGE_MIN_HA = 5;

/** The airports drawn, by IATA code, with the name the map gives each: NAIA alone today. */
export const AIRPORT_NAMES = { MNL: 'NAIA' };
/** Where an airport's terminals first show, named by their number; the airport gives way there. */
export const AIRPORT_TERMINAL_ZOOM = 13;

/** Famous places OSM maps too small, by OSM id, and the zoom each first shows at. */
export const PROMOTE = {
  w5131460: 11, // SM City North EDSA: one 3.7 ha building in OSM, the city's best-known mall
  w30177229: 12, // Robinsons Galleria
  w40190900: 12, // Glorietta
  w19571916: 12, // SM Araneta City: one 1.8 ha building in OSM, Cubao's mall
};
/** Places the rules would pick that the map should not name, by OSM id, each with why. */
export const EXCLUDE = {};

const HECTARE_M2 = 10_000;
const EARTH_M = 6_371_008.8;
const RADIAN = Math.PI / 180;

/** The metres between two [lng, lat], flattened at the first's latitude. */
export const metresBetween = ([lng1, lat1], [lng2, lat2]) =>
  Math.hypot((lng1 - lng2) * Math.cos(lat1 * RADIAN), lat1 - lat2) * RADIAN * EARTH_M;

/** A ring's area in square metres, flattened at its own latitude (fine at a park's size). */
export function ringAreaM2(ring) {
  const scale = Math.cos(ring[0][1] * RADIAN);
  let twice = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    twice += x0 * scale * y1 - x1 * scale * y0;
  }
  return (Math.abs(twice) / 2) * (RADIAN * EARTH_M) ** 2;
}

/** The polygons of a geometry, each [outer, ...holes]; none for a point or a line. */
const polygonsOf = (geometry) =>
  geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon'
      ? geometry.coordinates
      : [];

/** A geometry's area in hectares: its outlines less their holes; 0 for a point or a line. */
export function areaHa(geometry) {
  const m2 = polygonsOf(geometry).reduce(
    (sum, [outer, ...holes]) =>
      sum + ringAreaM2(outer) - holes.reduce((h, hole) => h + ringAreaM2(hole), 0),
    0,
  );
  return m2 / HECTARE_M2;
}

/** Whether a point is inside a geometry's outlines (its holes aside). */
export function isInside([lng, lat], geometry) {
  return polygonsOf(geometry).some(([ring]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
        inside = !inside;
    }
    return inside;
  });
}

/** The landmark kind of a feature's tags, or null when it is none the map names. */
export function mapLandmarkKind(tags) {
  if (!tags.name?.trim() && tags.aeroway !== 'aerodrome') return null;
  if (tags.disused || tags.abandoned || tags.construction) return null;
  if (tags.aeroway === 'aerodrome') return AIRPORT_NAMES[tags.iata] ? 'airport' : null;
  if (tags.aeroway === 'terminal') return 'airport-terminal';
  if (tags.shop === 'mall') return 'mall';
  if (tags.amenity === 'university' || tags.amenity === 'college') return 'university';
  if (tags.amenity === 'hospital') return 'hospital';
  if (tags.leisure === 'park' && tags.access !== 'private' && tags.access !== 'no') return 'park';
  return null;
}

/** The zoom a place first shows at, by its kind's rule, or null when it is too small. */
export function fromZoomOf({ id, kind, areaHa: ha, isKnown, isCollege }) {
  if (EXCLUDE[id]) return null;
  if (PROMOTE[id]) return PROMOTE[id];
  if (kind === 'airport') return 11;
  const rule = AREA_RULES[kind];
  if (!rule || (isCollege && !(isKnown && ha >= COLLEGE_MIN_HA))) return null;
  if (ha >= rule.z11 && isKnown) return 11;
  if (ha >= rule.z12) return 12;
  if (ha >= rule.z13 || (isKnown && ha >= rule.known13)) return 13;
  return null;
}

/** The terminal number (1 to 3, the only ones NAIA has) in a name (`NAIA Terminal 3`, `Terminal 2 South Wing`), or null. */
export const terminalNumberOf = (name) => name.match(/\bterminal\s*([123])\b/i)?.[1] ?? null;
