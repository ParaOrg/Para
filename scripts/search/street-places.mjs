// The city and barangay a street is in, for the line under its name: from the area files already
// committed (public/data/areas/v1, scripts/areas/), their outlines simplified to a few metres,
// which is closer than a street's middle needs.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { isInMultiPolygon } from '../areas/area-geometry.mjs';
import { areaLabel } from '../../src/features/routes/model/area-search.ts';

export const AREA_DIRECTORY = 'public/data/areas/v1';

/** The areas in the index, each with its outline's polygons. */
export function readAreas(dir = AREA_DIRECTORY) {
  const index = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  return index.areas.map((area) => {
    const outline = JSON.parse(readFileSync(join(dir, `${area.id}.json`), 'utf8'));
    return { ...area, displayName: areaLabel(area), polygons: outline.geometry.coordinates };
  });
}

const isInBox = ([west, south, east, north], [lng, lat]) =>
  lng >= west && lng <= east && lat >= south && lat <= north;

/**
 * Finds the city or municipality, and the barangay, a point is in, or null. Each area is
 * `{ id, displayName }`: a barangay OpenStreetMap names by its number alone is "Barangay 45".
 */
export function placeFinder(areas) {
  const find = (list, point) =>
    list.find((area) => isInBox(area.bbox, point) && isInMultiPolygon(point, area.polygons)) ??
    null;
  const towns = areas.filter((area) => area.kind !== 'barangay');
  const barangays = areas.filter((area) => area.kind === 'barangay');
  return {
    cityOf: (point) => find(towns, point),
    barangayOf: (point) => find(barangays, point),
  };
}
