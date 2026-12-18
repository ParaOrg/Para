import { isHotspotTapOn } from '@/shared/config/env';

/**
 * The hotspots on the commuter map, the owner's calls for now: no pins zoomed in, no dots zoomed
 * out, and no tap unless isHotspotTapOn, a tap on a box then the route's or the empty map's; the
 * boxes and names still say where each one is. The studio keeps its pins, dots and taps.
 */
export const HOTSPOT_MARKS = {
  shouldShowPins: false,
  dotKinds: [],
  isTappable: isHotspotTapOn,
} as const;
