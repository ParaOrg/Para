import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import type * as ModeStripes from './mode-stripes';
import { ROUTES_LINE } from './rail-rest-layers';
import { warmSoon } from './warm-programs';
import type { Direction } from '../model/routes';

/**
 * The public map's mode stripes from street zoom (mode-stripes.ts), cut from `directions` as they
 * are drawn (each its full line once read), keeping those `facingIds` names, as the resting layers
 * do, and told which are `lit`, for taps. Their chunk is fetched once the map is made, beside
 * the opening's own requests rather than in its code: in by the map's first idle, its twins join
 * that idle's warm-up (warmSoon), so no later frame compiles them, a tap's least of all. Until it
 * is in, the violet line is drawn from zoom 15 as before. The public map's alone: the studio and
 * the contributor page have no stripes, and they are never in RESTING_LAYERS, which the studio's
 * hiding filter loops over.
 */
export function useModeStripes(
  map: MapLibreMap | null,
  directions: readonly Direction[],
  facingIds: readonly string[],
  lit: readonly string[],
) {
  const [stripes, setStripes] = useState<typeof ModeStripes | null>(null);

  useEffect(() => {
    if (!map) return;
    let isLive = true;
    import('./mode-stripes')
      .then((chunk) => {
        if (isLive) setStripes(chunk);
      })
      .catch((error: unknown) =>
        console.warn('The map could not load its street-zoom route stripes.', error),
      );
    return () => {
      isLive = false;
    };
  }, [map]);

  // Shown once the routes' layers are in: useSavedRoutes adds them when the map is made, and this
  // runs again with each new `facingIds`.
  useEffect(() => {
    if (!map || !stripes || !map.getLayer(ROUTES_LINE)) return;
    stripes.showModeStripes(map, facingIds);
  }, [map, stripes, facingIds]);

  // Each direction's line as it arrives: its pieces patched into the stripes' source alone.
  useEffect(() => {
    if (!map || !stripes || !map.getLayer(ROUTES_LINE)) return;
    stripes.syncStripes(map, directions);
  }, [map, stripes, directions]);

  // What is lit, so a tap on a lit line is measured to the line drawn over its stripe.
  useEffect(() => {
    if (map && stripes) stripes.setLitStripes(map, lit);
  }, [map, stripes, lit]);

  useEffect(() => {
    if (!map || !stripes) return;
    return warmSoon(map, () => stripes.STRIPE_TWINS);
  }, [map, stripes]);
}
