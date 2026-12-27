import type { MapLibreMap } from 'maplibre-gl';

import { lookAt } from '@/features/routes/map/look-at';
import type { LngLat } from '@/shared/utils/geo';

import type { AddWay } from './add-way';
import type { SaveToast } from './save-toast';
import type { OtherStart } from './start-choices';
import type { SaveTarget } from './use-save-target';
import { roomOffset } from '../common/draw-room';
import type { Drawing } from '../drawing/use-drawing';
import { useOldParaRouteStart } from '../old-para-routes/use-old-para-route-start';
import { useOsmRouteStart, type StartableDrawing } from '../osm-routes/use-osm-route-start';

interface UseRouteStartsOptions {
  map: MapLibreMap | null;
  draw: StartableDrawing & Pick<Drawing, 'target' | 'cancel' | 'upload'>;
  /** Says something in the Playground's toast. */
  setNotice: (toast: SaveToast | null) => void;
  /** Starts drawing a route's empty slot by hand (useLoopClosing's startReturnTrip). */
  startReturnTrip: (routeId: string) => void;
  /** What the drawing saves into: a route's slot names a start's ends for it. */
  target: Pick<SaveTarget, 'travelEnds'>;
}

/**
 * The Playground's "start from" pickers (OSM, old Para), for a new route from the New + and for
 * a route's empty slot from "+ Add route". A line picked for a slot fills that slot.
 */
export function useRouteStarts({
  map,
  draw,
  setNotice,
  startReturnTrip,
  target,
}: UseRouteStartsOptions) {
  const osm = useOsmRouteStart({
    map,
    draw,
    setNotice,
    travelEnds: target.travelEnds,
  });
  const oldPara = useOldParaRouteStart({ map, draw, setNotice });

  /** "+ Add route"'s choice for a route's undrawn direction. */
  const addOtherWay = (routeId: string, how: AddWay) => {
    osm.closePicker();
    oldPara.closePicker();
    if (how === 'draw') startReturnTrip(routeId);
    if (how === 'osm') osm.openPicker({ routeId });
    if (how === 'old-para') oldPara.openPicker({ routeId });
  };

  /**
   * The sidebar's "Or start from", over a route with nothing drawn yet: its drawing gives way to
   * the picker, and the line picked is for the same route's slot, when it was for one.
   */
  const startInstead = (start: OtherStart) => {
    const { routeId } = draw.target;
    const slot = routeId ? { routeId } : null;
    draw.cancel();
    osm.closePicker();
    oldPara.closePicker();
    if (start === 'osm') osm.openPicker(slot);
    else oldPara.openPicker(slot);
  };

  // Seeded with a whole line, start to end, not drawn from its first click. An upload its editor
  // has said the drawing is not from is still where its line came from.
  const isWhole = osm.route !== null || !!oldPara.start?.part || draw.upload !== null;

  /** The drawing was seeded from an OSM or an old Para route. */
  const isFromRoute = osm.route !== null || oldPara.start !== null;
  /** Takes the camera to a place to check, clear of the drawing's panel. */
  const lookAtPlace = (at: LngLat) => lookAt(map, at, map ? roomOffset(map) : undefined);

  return { osm, oldPara, addOtherWay, startInstead, isWhole, isFromRoute, lookAt: lookAtPlace };
}

export type RouteStarts = ReturnType<typeof useRouteStarts>;
