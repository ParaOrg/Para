import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent } from 'react';

import { APP_MOVE } from '@/features/routes/map/map-view';
import type { LngLat } from '@/shared/utils/geo';

import { FOOT_ROOM, panelRoom } from '../common/draw-room';

/** Room round the box, and what the card over a phone's top stands on. */
const MARGIN_PX = 16;
const PHONE_HEAD_PX = 80;
/** The step's form is laid out, and has said how much of the map it takes (useDrawRoom). */
const SHEET_SETTLES_MS = 100;

/**
 * Brings the box being drawn out from under its form as the form's `step` changes, a phone's sheet
 * being taller at the details. A box already in sight whole, or too large for the room, stays where
 * the editor has it. `step` is null while no form stands over the map.
 */
export function useBoxInSight(
  map: MapLibreMap | null,
  ring: readonly LngLat[],
  step: string | null,
): void {
  const bringIn = useEffectEvent(() => {
    const [first] = ring;
    // A camera on its way there has the form's room already (useEditHotspot).
    if (!map || !first || map.isMoving()) return;
    const container = map.getContainer();
    const foot = parseFloat(getComputedStyle(container).getPropertyValue(FOOT_ROOM)) || 0;
    const room = {
      left: panelRoom(map) + MARGIN_PX,
      right: container.clientWidth - MARGIN_PX,
      top: foot > 0 ? PHONE_HEAD_PX : MARGIN_PX,
      bottom: container.clientHeight - foot - MARGIN_PX,
    };
    const corners = ring.map((corner) => map.project(corner));
    const [xs, ys] = [corners.map((p) => p.x), corners.map((p) => p.y)];
    const box = {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
    const by = (from: 'left' | 'top', to: 'right' | 'bottom') => {
      if (box[to] - box[from] > room[to] - room[from]) return 0;
      return Math.min(0, box[from] - room[from]) + Math.max(0, box[to] - room[to]);
    };
    const [x, y] = [by('left', 'right'), by('top', 'bottom')];
    if (x !== 0 || y !== 0) map.panBy([x, y], {}, APP_MOVE);
  });
  useEffect(() => {
    if (step === null) return;
    const settled = setTimeout(bringIn, SHEET_SETTLES_MS);
    return () => clearTimeout(settled);
  }, [map, step]);
}
