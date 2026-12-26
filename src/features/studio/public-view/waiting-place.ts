import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import type { PublicationState, PublicationSubject } from '../data/publication';

/** Routes and hotspots to look a waiting one up in. */
export interface OnMap {
  directions: readonly Direction[];
  hotspots: readonly Hotspot[];
}

/** Where a waiting route or hotspot stands. */
export type WaitingPlace =
  { kind: 'route'; lines: LngLat[][] } | { kind: 'hotspot'; hotspot: Hotspot };

/**
 * Where to show what waits: what reaches the map is on the studio's own already, and what leaves it
 * is on the published one alone. Null when neither has it, as while the studio's map still loads.
 */
export function waitingPlace(
  subject: PublicationSubject,
  inStudio: OnMap,
  published: PublicationState['published'],
): WaitingPlace | null {
  const { directions, hotspots } = subject.status === 'approved' ? inStudio : published;
  if (subject.kind === 'hotspot') {
    const hotspot = hotspots.find(({ id }) => id === subject.id);
    return hotspot ? { kind: 'hotspot', hotspot } : null;
  }
  const lines = directions.flatMap(({ routeId, shape }) =>
    routeId === subject.id && shape ? [shape.coordinates] : [],
  );
  return lines.length > 0 ? { kind: 'route', lines } : null;
}
