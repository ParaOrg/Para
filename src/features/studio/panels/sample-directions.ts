import type { DirectionRow } from '@/features/routes/model/routes';

/** Sample directions for the stories, shaped like saved rows. Not read from Supabase. */
export function sampleDirection(
  from: string,
  to: string,
  mode: DirectionRow['route']['mode'] = 'jeepney',
): DirectionRow {
  const id = `${mode}-${from}-${to}`;
  return {
    id,
    routeId: `route-${id}`,
    name: `${from} → ${to}`,
    originTerminal: null,
    destinationTerminal: null,
    shape: null,
    reversed: false,
    confidence: 'drawn',
    updatedAt: '2026-09-21T00:00:00Z',
    route: {
      id: `route-${id}`,
      signboard: null,
      routeCode: null,
      shortName: null,
      longName: null,
      mode,
      fareNote: null,
      fareAsOf: null,
      headHotspotId: from,
      tailHotspotId: to,
      via: null,
      name: `${from} – ${to}`,
    },
  };
}

/** Three directions going the same way, as a box bound the other way skips them. */
export const SAMPLE_SKIPPED: DirectionRow[] = [
  sampleDirection('Lagro', 'Philcoa'),
  sampleDirection('SM Fairview', 'Cubao', 'bus'),
  sampleDirection('Novaliches', 'Quiapo'),
];
