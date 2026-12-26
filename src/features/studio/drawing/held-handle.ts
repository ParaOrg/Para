import type { MapLibreMap } from 'maplibre-gl';

import type { HandleRef } from './curve-handles';
import type { FeatureCollection } from './draw-features';
import { isGeoJSON } from './draw-layers';
import type { HandleFeature } from './handle-features';
import { HANDLE_SRC } from './handle-layers';

/*
 * Which curve handle a mouse's press holds, kept in the handle source's own
 * data: the held feature's `held`, which the dot and diamond layers' fixed
 * filters pick by (handle-diamond.ts). Kept per map and written to whichever
 * handle source the map has at the time: a basemap's setStyle builds the
 * sources again, mid-press too.
 */

type Handles = FeatureCollection<HandleFeature>;

/** A map's handles as last drawn, and the one a press holds. */
interface HeldState {
  handles: Handles | null;
  held: HandleRef | null;
}

const states = new WeakMap<MapLibreMap, HeldState>();

/** The handles with the one `held` marked so, and no other. */
function markHeld(handles: Handles, held: HandleRef | null): Handles {
  return {
    ...handles,
    features: handles.features.map((f) => {
      const { seg, end } = f.properties;
      const isHeld = seg === held?.seg && end === held.end;
      return { ...f, properties: isHeld ? { seg, end, held: true } : { seg, end } };
    }),
  };
}

/** `state` kept for `map`, and its handles written to the map's handle source as it is now. */
function write(map: MapLibreMap, state: HeldState): void {
  states.set(map, state);
  const source = map.getSource(HANDLE_SRC);
  if (state.handles && isGeoJSON(source)) source.setData(markHeld(state.handles, state.held));
}

/** The handles drawn on the map (useDrawRendering), the one a press holds marked. */
export function drawHandles(map: MapLibreMap, handles: Handles): void {
  write(map, { handles, held: states.get(map)?.held ?? null });
}

/**
 * The handle `held` drawn as a diamond and not as a dot, or (null) every handle a dot again: the
 * handles last drawn, written again with it marked.
 */
export function holdHandle(map: MapLibreMap, held: HandleRef | null): void {
  write(map, { handles: states.get(map)?.handles ?? null, held });
}
