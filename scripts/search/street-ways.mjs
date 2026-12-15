// Which OpenStreetMap ways are streets the studio's street search lists, and how the ways of one
// street become one street per city (scripts/search/streets.mjs). Plain JS beside the app's own
// name rules (src/features/studio/maps/street-names.ts), so a street's fold is the search's.

import { haversine } from '../../src/shared/utils/geo.ts';
import { foldStreetName } from '../../src/features/studio/maps/street-names.ts';

/** How big a road each kind of highway is, 0 the biggest: the search lists the bigger first. */
const ROAD_SIZE = {
  motorway: 0,
  motorway_link: 0,
  trunk: 0,
  trunk_link: 0,
  primary: 0,
  primary_link: 0,
  secondary: 0,
  secondary_link: 0,
  tertiary: 1,
  tertiary_link: 1,
  unclassified: 2,
  residential: 2,
  living_street: 2,
  service: 2,
  pedestrian: 2,
  track: 2,
  road: 2,
  busway: 2,
};
/** Other names a street goes by, searched as its name is. */
const OTHER_NAME_TAGS = ['alt_name', 'old_name', 'short_name'];
/** The most other names a street keeps: a few spellings, not every one a mapper tried. */
const MOST_OTHER_NAMES = 4;
/** Two ways of one name and city this close, an end of one to any point of the other, are one street. */
export const SAME_STREET_M = 150;
const CELL_DEG = SAME_STREET_M / 111_000;

/** A way's road size, or null when it is not a street: a footway, a path, steps, a road being built. */
export function roadSizeOf(tags) {
  if (!tags.name?.trim()) return null;
  return ROAD_SIZE[tags.highway] ?? null;
}

/** A way's other names, `;`-separated values split, in tag order. */
export const otherNamesOf = (tags) =>
  OTHER_NAME_TAGS.flatMap((key) => (tags[key] ?? '').split(';'))
    .map((name) => name.trim())
    .filter((name) => name !== '');

/** Every position of a line or a closed way's outline, in order. */
export function positionsOf(geometry) {
  if (geometry.type === 'LineString') return geometry.coordinates;
  if (geometry.type === 'Polygon') return geometry.coordinates.flat();
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat(2);
  return [];
}

const wayNumber = (id) => Number(id.slice(1));

/** The ways of one group joined where an end of one lies within SAME_STREET_M of the other. */
function joinedWays(ways) {
  const parent = ways.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const cells = new Map();
  const cellOf = ([lng, lat]) => [Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)];
  ways.forEach(({ line }, i) => {
    for (const point of line) {
      const key = cellOf(point).join(',');
      const held = cells.get(key);
      if (held) held.push([i, point]);
      else cells.set(key, [[i, point]]);
    }
  });
  ways.forEach(({ line }, i) => {
    for (const end of [line[0], line[line.length - 1]]) {
      const [x, y] = cellOf(end);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const [j, point] of cells.get(`${x + dx},${y + dy}`) ?? [])
            if (root(j) !== root(i) && haversine(end, point) <= SAME_STREET_M)
              parent[root(j)] = root(i);
    }
  });
  const joined = new Map();
  ways.forEach((way, i) => {
    const held = joined.get(root(i));
    if (held) held.push(way);
    else joined.set(root(i), [way]);
  });
  return [...joined.values()];
}

/** The name most of a street's ways carry; the first way's among equals. */
function commonName(ways) {
  const counts = new Map();
  for (const { name } of ways) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}

/** One street from its ways: its first way's id, its name and other names, size, line and city. */
function streetOf(ways, city) {
  const name = commonName(ways);
  const seen = new Set([foldStreetName(name)]);
  const otherNames = [];
  for (const other of ways.flatMap((way) => [way.name, ...way.otherNames])) {
    const folded = foldStreetName(other);
    if (folded === '' || seen.has(folded) || otherNames.length >= MOST_OTHER_NAMES) continue;
    seen.add(folded);
    otherNames.push(other);
  }
  const positions = ways.flatMap(({ line }) => line);
  const mean = [0, 1].map(
    (axis) => positions.reduce((sum, p) => sum + p[axis], 0) / positions.length,
  );
  const point = positions.reduce((best, p) =>
    haversine(p, mean) < haversine(best, mean) ? p : best,
  );
  const roadSize = Math.min(...ways.map((way) => way.roadSize));
  return { id: ways[0].id, name, otherNames, roadSize, city, positions, point };
}

/**
 * The streets: the ways grouped by folded name and the city each one's middle lies in, then each
 * group joined into streets (joinedWays). One street per city, so a road through four cities is
 * four results, each saying its city, and two streets of one name in a city far apart are two.
 */
export function streetsOf(ways, cityOf) {
  const groups = new Map();
  for (const way of [...ways].sort((a, b) => wayNumber(a.id) - wayNumber(b.id))) {
    const city = cityOf(way.line[Math.floor(way.line.length / 2)]);
    const key = `${foldStreetName(way.name)}|${city?.id ?? ''}`;
    const group = groups.get(key);
    if (group) group.ways.push(way);
    else groups.set(key, { city, ways: [way] });
  }
  return [...groups.values()].flatMap(({ city, ways: grouped }) =>
    joinedWays(grouped).map((joined) => streetOf(joined, city)),
  );
}
