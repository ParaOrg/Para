import { bboxContains, type BBox, type LngLat } from '@/shared/utils/geo';

import type { SearchRow } from './search-rows';
import type { Spot } from './spot-source';
import { foldStreetName } from './street-names';
import { isStreetSpot } from './street-search';
import type { FoldedLandmark } from '../model/para-place-names';
import type { Landmark } from '../published/landmark-file-schema';

/** How far past a street's box the landmark file's point of it may lie: about 100 m. */
const NEAR_DEG = 0.001;

// A street's spot, and a landmark, is the same object while its file is held, so its name is
// folded once: one letter finds hundreds.
const folds = new WeakMap<Spot | Landmark, string>();
const foldOf = (street: Spot | Landmark): string => {
  const held = folds.get(street);
  if (held !== undefined) return held;
  const folded = foldStreetName('label' in street ? street.label : street.name);
  folds.set(street, folded);
  return folded;
};

const padded = ([west, south, east, north]: BBox): BBox => [
  west - NEAR_DEG,
  south - NEAR_DEG,
  east + NEAR_DEG,
  north + NEAR_DEG,
];

/**
 * The rows without the landmark file's major streets that a street file's row names too, around
 * the same place: that row says the street's city and fits the camera to it. A landmark street no
 * street row covers stays, as when the street files did not load.
 */
export function withoutRepeatedStreets(rows: readonly SearchRow[]): SearchRow[] {
  const landmarkStreets = new Set<string>();
  for (const row of rows) {
    if (row.type === 'landmark' && row.match.landmark.kind === 'street')
      landmarkStreets.add(foldOf(row.match.landmark));
  }
  if (landmarkStreets.size === 0) return [...rows];
  const boxesByName = new Map<string, BBox[]>();
  for (const row of rows) {
    if (row.type !== 'spot' || !isStreetSpot(row.match.spot) || !row.match.spot.box) continue;
    const folded = foldOf(row.match.spot);
    if (!landmarkStreets.has(folded)) continue;
    boxesByName.set(folded, [...(boxesByName.get(folded) ?? []), padded(row.match.spot.box)]);
  }
  return rows.filter((row) => {
    if (row.type !== 'landmark' || row.match.landmark.kind !== 'street') return true;
    const { landmark } = row.match;
    const boxes = boxesByName.get(foldOf(landmark)) ?? [];
    return !boxes.some((box) => bboxContains(box, landmark.point));
  });
}

/**
 * Where the hintuans near a picked spot are looked for from: a major street's points along it,
 * which only the landmark file has (the street the spot's row stands for, as above); else the
 * spot's own point.
 */
export function reachOfSpot(spot: Spot, landmarks: readonly FoldedLandmark[]): LngLat[] {
  if (!isStreetSpot(spot) || !spot.box) return [spot.point];
  const box = padded(spot.box);
  const along = landmarks.filter(
    ({ landmark }) =>
      landmark.kind === 'street' &&
      bboxContains(box, landmark.point) &&
      foldOf(landmark) === foldOf(spot),
  );
  return [spot.point, ...along.flatMap(({ landmark }) => landmark.reach)];
}
