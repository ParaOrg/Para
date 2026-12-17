import type { SearchRow } from '@/features/routes/search/search-rows';
import type { Spot } from '@/features/routes/search/spot-source';
import { foldStreetName } from '@/features/routes/search/street-names';
import { isStreetSpot } from '@/features/routes/search/street-search';
import { bboxContains, type BBox } from '@/shared/utils/geo';

/** How far past a street's box the landmark file's point of it may lie: about 100 m. */
const NEAR_DEG = 0.001;

// A street's spot is the same object while its file is held, so its name is folded once.
const folds = new WeakMap<Spot, string>();
const foldOf = (spot: Spot): string => {
  const held = folds.get(spot);
  if (held !== undefined) return held;
  const folded = foldStreetName(spot.label);
  folds.set(spot, folded);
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
      landmarkStreets.add(foldStreetName(row.match.landmark.name));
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
    const { name, point } = row.match.landmark;
    const boxes = boxesByName.get(foldStreetName(name)) ?? [];
    return !boxes.some((box) => bboxContains(box, point));
  });
}
