import type { MapLibreMap } from 'maplibre-gl';
import { useSyncExternalStore } from 'react';

import {
  applyBasemap,
  readBasemap,
  rememberBasemap,
  type Basemap,
} from '@/features/routes/map/basemap';
import { readLocationLabels, rememberLocationLabels } from '@/features/routes/map/location-labels';

import { canKeep } from './can-keep';
import { STUDIO_BASEMAPS } from '../drawing/studio-basemaps';

/** How the studio's map is drawn: its design, and whether the design's own names show. */
export interface MapLook {
  basemap: Basemap;
  areLabelsShown: boolean;
}

// One for the page, outside React: the map tools' card and Settings both read and change it, and
// a change in either shows in the other. Read from the device the first time it is asked for, so
// after startStudioBasemap (main.tsx).
let look: MapLook | null = null;
const listeners = new Set<() => void>();

export function readMapLook(): MapLook {
  look ??= {
    basemap: readBasemap(STUDIO_BASEMAPS),
    areLabelsShown: readLocationLabels('studio'),
  };
  return look;
}

export function subscribeMapLook(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The studio map's look now, kept up with whichever control changes it. */
export function useMapLook(): MapLook {
  return useSyncExternalStore(subscribeMapLook, readMapLook);
}

/** Draws the look on the map and tells who reads it. Whether the device keeps it for next time. */
function change(map: MapLibreMap, next: MapLook): boolean {
  look = next;
  applyBasemap(map, next.basemap, next.areLabelsShown);
  listeners.forEach((listener) => listener());
  return canKeep();
}

/** Switches the map's design. False when this browser keeps nothing, so it lasts for this visit. */
export function pickBasemap(map: MapLibreMap, basemap: Basemap): boolean {
  const now = readMapLook();
  if (basemap.id === now.basemap.id) return canKeep();
  rememberBasemap(basemap, STUDIO_BASEMAPS);
  return change(map, { ...now, basemap });
}

/** Shows or hides the design's own names. False when this browser keeps nothing. */
export function setLabelsShown(map: MapLibreMap, areLabelsShown: boolean): boolean {
  const now = readMapLook();
  if (areLabelsShown === now.areLabelsShown) return canKeep();
  rememberLocationLabels('studio', areLabelsShown);
  return change(map, { ...now, areLabelsShown });
}
