import { BASEMAP_STORAGE_KEY } from '@/features/routes/map/early-style';

import { STUDIO_BASEMAP_KEY, STUDIO_BASEMAPS } from './studio-basemaps';

/**
 * The studio's first visit on a device, under a key of its own: it starts on the map style the
 * device kept while every page shared one key, else on Warm, and writes that down. So the shared
 * key is read once, and a style picked on the public map later never changes the studio's.
 */
export function startStudioBasemap(): void {
  try {
    if (localStorage.getItem(STUDIO_BASEMAP_KEY) !== null) return;
    const kept = localStorage.getItem(BASEMAP_STORAGE_KEY);
    const start = STUDIO_BASEMAPS.find((b) => b.id === kept) ?? STUDIO_BASEMAPS[0];
    localStorage.setItem(STUDIO_BASEMAP_KEY, start.id);
  } catch {
    // Blocked storage: the studio opens on its default.
  }
}
