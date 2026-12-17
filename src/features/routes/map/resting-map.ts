import type { ExpressionSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo } from 'react';

import { RESTING_FILTER, RESTING_LAYERS, ROUTES_LINE } from './rail-rest-layers';
import { NAMES_FROM } from './saved-hotspots-labels';
import { HIT } from './saved-routes-layers';
import { useModeStripes } from './use-mode-stripes';
import { restingDirections } from '../model/compass-way';
import type { WayRule } from '../model/departures';
import { passesModePicks, type ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

/** A filter keeping the directions named. */
const keeping = (ids: readonly string[]): ExpressionSpecification => [
  'in',
  ['get', 'id'],
  ['literal', ids],
];

/**
 * The public map's routes at rest: the kinds of ride the map's filter picks (`picks`, none being
 * all), each drawn the one way round its route list would show it by default (`way`, the rule the
 * lists hold: restingDirections), so the map and the cards never disagree. A tap finds those and
 * whatever is lit (`lit`: a list's, a trip's, a hotspot card's, drawn by the lit layers whichever
 * way they run), and still lists every direction of the routes under it (useRouteTaps). The filters
 * are set on the resting layers, the street-zoom stripes (useModeStripes) and the tap target, which
 * a basemap switch carries over with them (styleTransform).
 */
export function useFacingRoutes(
  map: MapLibreMap | null,
  directions: readonly Direction[],
  picks: ModePicks,
  lit: readonly string[],
  way: WayRule,
) {
  // Memoised: a stable list for the effects below, each of which lays the routes' tiles out again.
  const facingIds = useMemo(
    () =>
      restingDirections(
        directions.filter((direction) => passesModePicks(direction, picks)),
        way,
      ).map((direction) => direction.id),
    [directions, picks, way],
  );
  // One filter for the resting layers, the one the stripes build from the same ids: a stable
  // reference for the effect.
  const facing = useMemo(() => keeping(facingIds), [facingIds]);

  // The layers are there already: useSavedRoutes, called before this on the page, adds them in an
  // effect of the same commit, which runs first. The editor's hiding filter on the same layers
  // (useSavedRoutesLayers) would take this one's place; the public map never hides a direction.
  useEffect(() => {
    if (!map || !map.getLayer(ROUTES_LINE)) return;
    for (const id of RESTING_LAYERS) map.setFilter(id, ['all', RESTING_FILTER[id], facing]);
  }, [map, facing]);
  useModeStripes(map, directions, facingIds, lit);
  useEffect(() => {
    if (!map || !map.getLayer(HIT)) return;
    map.setFilter(HIT, keeping([...facingIds, ...lit]));
  }, [map, facingIds, lit]);
}

/**
 * The hotspot boxes at rest, their surface and edge: saved-hotspots-layers.ts's FILL and OUTLINE,
 * written out. Imported, they would be two more names the shared chunk hands this page's own, and
 * that weighed 200 B gzipped against its budget (measured 2026-12-10); resting-map-test holds them
 * to the layers' own.
 */
export const BOX_LAYERS = ['saved-stops-fill', 'saved-stops-outline'] as const;

/**
 * The public map's hotspot boxes at rest only from where their names come (NAMES_FROM, the scale
 * bar's 100 px under 500 m): farther out, at the opening view, the routes alone. A box lit or
 * chosen is drawn by its own layers at any zoom; the studio's boxes show at every zoom. Set once,
 * the layers there already (useSavedHotspots, called before this on the page), and carried over a
 * basemap switch with them (styleTransform).
 */
export function useHotspotBoxesCloseIn(map: MapLibreMap | null) {
  useEffect(() => {
    if (!map) return;
    for (const id of BOX_LAYERS) {
      if (map.getLayer(id)) map.setLayerZoomRange(id, NAMES_FROM, 24);
    }
  }, [map]);
}
