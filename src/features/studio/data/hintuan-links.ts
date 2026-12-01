import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { ServedRoute } from '@/features/routes/model/routes';
import { hintuansAlong, type TravelEnds } from '@/features/routes/model/stops-along';

import type { Link } from './route-draft-state';

/**
 * The hintuan rule for one drawn line: its links, and which hotspots the rule
 * decides. `ends`, the direction's own in travel order (undefined on a loop),
 * as hintuansAlong takes them: a road direction stops beside a box only when
 * they are known. Pure, like the draft state (route-draft-state.ts).
 */
export function hintuanLinksFor(
  line: readonly [number, number][],
  hotspots: readonly HotspotRow[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
): { fresh: Link[]; managed: Set<string> } {
  const managed = hotspots.filter(
    (h) => h.area && (h.kind === 'hintuan' || (route.isLoop === true && h.kind === 'terminal')),
  );
  return {
    fresh: hintuansAlong(line, managed, route, ends).map(({ hotspot, index }) => ({
      stop_id: hotspot.id,
      stop_sequence: index,
    })),
    managed: new Set(managed.map((h) => h.id)),
  };
}
