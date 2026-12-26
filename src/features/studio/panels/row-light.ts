import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import { liveryOf } from '@/features/routes/model/liveries';
import { directionEnds, type DirectionRow } from '@/features/routes/model/routes';

type CardLight = Parameters<ReturnType<typeof useSavedRoutes<DirectionRow>>['highlightCard']>[0];

/** What the map lights while a row of the list is pointed at: its own line alone. */
export function rowLight(direction: DirectionRow): CardLight {
  return {
    where: 'list',
    card: direction.id,
    from: directionEnds(direction).from,
    ids: [direction.id],
    livery: liveryOf(direction),
  };
}
