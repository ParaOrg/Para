import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { isDrawn, type DirectionRow } from '@/features/routes/model/routes';

import { directionTitle } from '../common/direction-title';

/** The routes that end at this hotspot, as their panels name them, each once: its way out, or the one way it has. */
export function routesEndingAt(hotspot: HotspotRow, directions: readonly DirectionRow[]): string[] {
  const ending = directions.filter(
    (v) => v.route.headHotspotId === hotspot.id || v.route.tailHotspotId === hotspot.id,
  );
  const routeIds = new Set(ending.map((v) => v.routeId));
  return [...routeIds].flatMap((id) => {
    const ways = ending.filter((v) => v.routeId === id);
    const named = ways.find((v) => isDrawn(v) && !v.reversed) ?? ways.find(isDrawn) ?? ways[0];
    return named ? [directionTitle(named)] : [];
  });
}

/**
 * Why the hotspot cannot be taken down, in the words its panel shows, or null
 * when nothing ends there. A route's end cannot go while the route names it:
 * the database refuses (0006's foreign keys), so this check gives the notice
 * instead of the database's refusal.
 */
export function endsRefusal(
  hotspot: HotspotRow,
  directions: readonly DirectionRow[],
): string | null {
  const ending = routesEndingAt(hotspot, directions);
  if (ending.length === 0) return null;
  return (
    `“${hotspotLabel(hotspot)}” is where ${ending.join(', ')} ${ending.length === 1 ? 'ends' : 'end'}. ` +
    `Delete ${ending.length === 1 ? 'that route' : 'those routes'} first.`
  );
}
