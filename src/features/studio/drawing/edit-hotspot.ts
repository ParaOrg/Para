import { hotspotRing, type HotspotRow } from '@/features/routes/model/hotspots';

import { stationOf } from './station-entry-points';
import type { Drawing } from './use-drawing';

/** Opens a saved hotspot's box for editing, a station's with its entry points. */
export const editHotspot = (draw: Pick<Drawing, 'loadArea'>, hotspot: HotspotRow): void =>
  draw.loadArea(hotspot.kind, hotspot.id, hotspotRing(hotspot), { station: stationOf(hotspot) });
