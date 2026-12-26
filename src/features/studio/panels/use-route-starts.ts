import type { MapLibreMap } from 'maplibre-gl';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import type { AddWay } from './add-way';
import { sameWayNotice } from './return-trip-notes';
import type { SaveToast } from './save-toasts';
import type { OtherStart } from './start-choices';
import type { SaveTarget } from './use-save-target';
import type { Drawing } from '../drawing/use-drawing';
import { useOldParaRouteStart } from '../old-para-routes/use-old-para-route-start';
import { useOsmRouteStart, type StartableDrawing } from '../osm-routes/use-osm-route-start';

interface UseRouteStartsOptions {
  map: MapLibreMap | null;
  draw: StartableDrawing & Pick<Drawing, 'target' | 'cancel' | 'upload'>;
  /** Says something in the Playground's toast. */
  setNotice: (toast: SaveToast | null) => void;
  /** The saved directions, for the slot's route and its drawn way, and the hotspots they end at. */
  saved: { directions: readonly DirectionRow[] };
  hotspots: { hotspots: readonly Hotspot[] };
  /** Starts drawing a route's empty slot by hand (useLoopClosing's startReturnTrip). */
  startReturnTrip: (routeId: string) => void;
  /** What the drawing saves into: a route's slot names a start's ends for it. */
  target: Pick<SaveTarget, 'travelEnds'>;
}

/**
 * The Playground's "start from" pickers (OSM, old Para), for a new route from the New + and for
 * a route's empty slot from "+ Add route". A line picked for a slot fills that slot, and one
 * that plainly runs the same way as the route's drawn direction is said in the toast.
 */
export function useRouteStarts({
  map,
  draw,
  setNotice,
  saved: { directions },
  hotspots: { hotspots },
  startReturnTrip,
  target,
}: UseRouteStartsOptions) {
  const onSlotStart = (routeId: string, line: readonly LngLat[]) => {
    const notice = sameWayNotice(directions, routeId, hotspots, line);
    if (notice) setNotice({ kind: 'problem', text: notice });
  };
  const osm = useOsmRouteStart({
    map,
    draw,
    setNotice,
    onSlotStart,
    travelEnds: target.travelEnds,
  });
  const oldPara = useOldParaRouteStart({ map, draw, setNotice, onSlotStart });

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

  return { osm, oldPara, addOtherWay, startInstead, isWhole };
}

export type RouteStarts = ReturnType<typeof useRouteStarts>;
