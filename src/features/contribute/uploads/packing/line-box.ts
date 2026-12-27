import type { LngLat } from '@/shared/utils/geo';

import type { ContributionPayload } from '../../api/contribution-payload-schema';

/** The Philippines, as the database checks it. */
const BOX = { south: 4, north: 22, west: 116, east: 127 } as const;

/** Whether the database takes a point here. */
export const inBox = (lat: number, lng: number): boolean =>
  lat >= BOX.south && lat <= BOX.north && lng >= BOX.west && lng <= BOX.east;

/** The corners of a ride's line, as the upload gives them; null with no line. */
export function boxOf(
  line: readonly LngLat[],
): Pick<ContributionPayload, 'west' | 'south' | 'east' | 'north'> {
  if (line.length === 0) return { west: null, south: null, east: null, north: null };
  const lngs = line.map(([lng]) => lng);
  const lats = line.map(([, lat]) => lat);
  return {
    west: Math.min(...lngs),
    south: Math.min(...lats),
    east: Math.max(...lngs),
    north: Math.max(...lats),
  };
}
