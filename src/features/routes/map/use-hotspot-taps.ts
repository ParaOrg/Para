import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

import { areTapsHeld } from './held-taps';
import { setHotspotsTappable } from './hotspot-tappable';
import { featuresUnder } from './hover-query';
import {
  ROUTES_HIT_LAYER,
  HOTSPOTS_FILL_LAYER,
  HOTSPOT_TAP_LAYERS,
  bindHover,
  resolveTap,
  tapTargets,
} from './tap';
import { isEmptyTapAnswered } from './use-empty-map-tap';
import type { Hotspot } from '../model/hotspots';

/*
 * A tap on the saved hotspots: what it opens, lists or lets go.
 */

const FILL = HOTSPOTS_FILL_LAYER;
const ROUTES_HIT = ROUTES_HIT_LAYER;

/**
 * Binds the map's click once, and the pointer over a box where a pointer
 * can hover, from when one can (bindHover). The handler reads today's
 * hotspots and whether the editor is drawing through `read`, and answers
 * through the hook's setters (`set`), which never change. Not `isTappable` (the public map's, for
 * now), a tap on a hotspot is no hotspot's, and no hand shows over one.
 */
export function useHotspotTaps<S extends Hotspot>(
  map: MapLibreMap | null,
  read: { drawing: RefObject<boolean>; byId: RefObject<Map<string, S>> },
  set: { selectedId: (id: string | null) => void; candidates: (c: S[]) => void },
  isTappable = true,
) {
  // Refs and setters: the same each render, so the click is bound once per map.
  const { drawing, byId } = read;
  const { selectedId: setSelectedId, candidates: setCandidates } = set;
  useEffect(() => {
    if (!map || !map.getLayer(FILL)) return;
    setHotspotsTappable(map, isTappable);
    const canvas = map.getCanvas();

    // Over a route line, the pointer is the line's (the routes hook sets it).
    const routeUnder = (e: MapMouseEvent) => featuresUnder(map, e, [ROUTES_HIT]).length > 0;

    // One handler, one box, sized for the finger: nothing deselects (unless the page answers it,
    // isEmptyTapAnswered), one hotspot opens its card, several side by side go to the sheet. A tap
    // inside a box is the hotspot's alone, a route through it or not
    // (tapTargets); the routes hook reads the same tap and keeps its half.
    const onMapClick = (e: MapMouseEvent) => {
      if (drawing.current || areTapsHeld(map)) return;
      const out = resolveTap(tapTargets(map, e.point, e.originalEvent));
      if (out.kind === 'hotspot') {
        setSelectedId(out.hotspotId);
        setCandidates([]);
      } else if (out.kind === 'several') {
        setSelectedId(null);
        setCandidates(out.hotspotIds.map((id) => byId.current.get(id)).filter((s) => !!s));
      } else if (!isEmptyTapAnswered(map)) {
        setSelectedId(null);
        setCandidates([]);
      }
    };
    const enter = (e: MapMouseEvent) => {
      if (!drawing.current && !routeUnder(e)) canvas.style.cursor = 'pointer';
    };
    const leave = () => {
      if (!drawing.current) canvas.style.cursor = '';
    };

    map.on('click', onMapClick);
    // The hand over a box, its pin or its dot only where a pointer can hover,
    // and from when one can, as over a line (use-route-taps.ts; bindHover).
    const unhovers = isTappable
      ? HOTSPOT_TAP_LAYERS.map((layer) =>
          bindHover(map, layer, enter, leave, () => !areTapsHeld(map)),
        )
      : [];
    return () => {
      map.off('click', onMapClick);
      for (const unhover of unhovers) unhover();
      setHotspotsTappable(map, true);
    };
  }, [map, drawing, byId, setSelectedId, setCandidates, isTappable]);
}
