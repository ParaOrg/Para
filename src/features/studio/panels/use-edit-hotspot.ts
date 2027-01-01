import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

import { flyTo } from '@/features/routes/map/flight';
import { APP_MOVE } from '@/features/routes/map/map-view';
import type { HotspotRow } from '@/features/routes/model/hotspots';

import { drawingPadding } from '../common/draw-room';
import { useFetchHotspotToEdit } from '../data/use-hotspot-to-edit-query';
import { editHotspot } from '../drawing/edit-hotspot';
import type { Drawing } from '../drawing/use-drawing';

/** Its box is a few pixels across from further out than this, too small to take its corners. */
const EDIT_ZOOM = 16;
/** Room round the box: a phone's card over its top takes this much. */
const FORM_MARGIN_PX = 80;

interface UseEditHotspotOptions {
  hotspot: HotspotRow;
  map: MapLibreMap | null;
  draw: Pick<Drawing, 'loadArea'>;
  /** Closes every card: Edit starts a drawing. */
  onCloseAll: () => void;
}

/**
 * Edit on a hotspot's panel: the editor's own draft of it when there is one, so a save builds on
 * it. A draft that could not be read is not opened over: `hasFailed`, until it is tried again.
 */
export function useEditHotspot({ hotspot, map, draw, onCloseAll }: UseEditHotspotOptions) {
  const fetchToEdit = useFetchHotspotToEdit();
  const [hasFailed, setHasFailed] = useState(false);
  // One Edit at a time: a second press while the draft is read is dropped.
  const isReading = useRef(false);
  // A panel closed, or another hotspot tapped, while the draft was read: that Edit is dropped.
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const edit = async () => {
    if (isReading.current) return;
    setHasFailed(false);
    isReading.current = true;
    let opened: HotspotRow;
    try {
      opened = (await fetchToEdit(hotspot)).hotspot;
    } catch {
      if (isMounted.current) setHasFailed(true);
      return;
    } finally {
      isReading.current = false;
    }
    if (!isMounted.current) return;
    onCloseAll();
    // In close enough to take its corners; already that close, the map stays where it is.
    // Its middle goes to the middle of what the form leaves of the map.
    if (map && map.getZoom() < EDIT_ZOOM) {
      const { left, right, top, bottom } = drawingPadding(map, FORM_MARGIN_PX);
      flyTo(
        map,
        {
          center: hotspot.point.coordinates,
          zoom: EDIT_ZOOM,
          offset: [(left - right) / 2, (top - bottom) / 2],
        },
        APP_MOVE,
      );
    }
    editHotspot(draw, opened);
  };
  return { edit: () => void edit(), hasFailed, clearFailure: () => setHasFailed(false) };
}
