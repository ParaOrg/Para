import { routeName } from '@/features/routes/model/route-names';
import type { DirectionRow } from '@/features/routes/model/routes';

/** Sample directions for the stories, shaped like saved rows. Not read from Supabase. */
export function sampleDirection(
  from: string,
  to: string,
  mode: DirectionRow['route']['mode'] = 'jeepney',
  via: string | null = null,
): DirectionRow {
  const id = [mode, from, to, via].filter(Boolean).join('-');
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
      via,
      name: routeName(from, to, via),
    },
  };
}

/** Three directions going the same way, as a box bound the other way skips them. */
export const SAMPLE_SKIPPED: DirectionRow[] = [
  sampleDirection('Lagro', 'Philcoa'),
  sampleDirection('SM Fairview', 'Cubao', 'bus'),
  sampleDirection('Novaliches', 'Quiapo'),
];

/** Names as long as they come, two of them alike but for their via. */
export const SAMPLE_LONG: DirectionRow[] = [
  sampleDirection(
    'San Jose del Monte City Hall Terminal',
    'Parañaque Integrated Terminal Exchange',
    'e_jeepney',
  ),
  sampleDirection('SM Fairview', 'Bagong Silang Kanan 5', 'jeepney', 'Quirino Highway'),
  sampleDirection('SM Fairview', 'Bagong Silang Kanan 5', 'jeepney', 'Zabarte Road'),
];

/** Whether nothing in `element` runs off its side, its scrolling lists included. */
export const fitsItsWidth = (element: Element): boolean =>
  [element, ...element.querySelectorAll('ul')].every((e) => e.scrollWidth <= e.clientWidth);
