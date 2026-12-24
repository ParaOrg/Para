import type { LngLat } from '@/shared/utils/geo';

import type { Contribution } from '../data/contributions-read';

const centreOf = ([west, south, east, north]: readonly [
  number,
  number,
  number,
  number,
]): LngLat => [(west + east) / 2, (south + north) / 2];

/** Each recording as one feature: its line, or a dot at its box's centre when it has no line. */
export function uploadsData(contributions: readonly Contribution[]) {
  const hasLine = (c: Contribution) => c.line !== null && c.line.length >= 2;
  const lines = contributions.filter(hasLine).map((c) => ({
    type: 'Feature' as const,
    properties: { id: c.id, hidden: c.hiddenAt !== null },
    geometry: { type: 'LineString' as const, coordinates: (c.line ?? []).map((p) => [...p]) },
  }));
  const dots = contributions
    .filter((c) => !hasLine(c))
    .flatMap((c) => (c.box ? [{ id: c.id, at: centreOf(c.box), hidden: c.hiddenAt !== null }] : []))
    .map(({ id, at, hidden }) => ({
      type: 'Feature' as const,
      properties: { id, hidden },
      geometry: { type: 'Point' as const, coordinates: [...at] },
    }));
  return { type: 'FeatureCollection' as const, features: [...lines, ...dots] };
}
