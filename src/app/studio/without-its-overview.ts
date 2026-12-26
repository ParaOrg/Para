import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

/**
 * The cards' state for the layer both maps draw them with, less the two controls the studio has
 * places of its own for: its way back is BackToRoute, and the list's filter stands beside Vice
 * Versa at every width, the right edge being the map tools'.
 */
export function withoutItsOverview(
  routeCards: RouteCardsState<DirectionRow, HotspotRow>,
): RouteCardsState<DirectionRow, HotspotRow> {
  const { camera } = routeCards;
  return {
    ...routeCards,
    floats: true,
    camera: { ...camera, overviewButton: { ...camera.overviewButton, isShown: false } },
  };
}
