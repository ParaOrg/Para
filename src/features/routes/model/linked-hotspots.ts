import type { LngLat } from '@/shared/utils/geo';

import type { Hotspot, HotspotLink } from './hotspots';
import { orderLinked } from './timeline';

/** The hotspots `links` name for one direction, in the order its line reaches them (orderLinked). */
export function linkedHotspots<S extends Hotspot>(
  links: readonly HotspotLink[],
  hotspots: readonly S[],
  directionId: string,
  line: readonly LngLat[],
): S[] {
  return orderLinked(
    links
      .filter((l) => l.directionId === directionId)
      .map((l) => ({
        hotspot: hotspots.find((s) => s.id === l.hotspotId),
        sequence: l.sequence,
      }))
      .filter((l): l is { hotspot: S; sequence: number } => !!l.hotspot),
    line,
  );
}
