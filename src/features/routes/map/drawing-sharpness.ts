import type { MapLibreMap } from 'maplibre-gl';

/**
 * The most pixels the map draws per CSS pixel. A budget phone at 3× shares its memory with its
 * graphics chip, and a drawing surface at 3× holds 9 pixels for each one on the page: at 2× it
 * holds 4, 55% less, and a map's lines and labels look the same at arm's length.
 */
export const MAX_DRAWING_PIXEL_RATIO = 2;

/** The pixel ratio the map draws at: the screen's, at most MAX_DRAWING_PIXEL_RATIO. */
export function drawingPixelRatio(devicePixelRatio: number): number {
  const screen = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(screen, MAX_DRAWING_PIXEL_RATIO);
}

/**
 * Keeps the map's pixel ratio capped as the screen's changes: a browser zoom, or the window moved
 * to another screen, each of which resizes the window. MapLibre reads devicePixelRatio afresh only
 * when no ratio is set, so with the cap set the map would keep the ratio it opened with: blurry at
 * 150% after opening at 100%. Stops with the map.
 */
export function followDrawingPixelRatio(map: MapLibreMap): void {
  const handleResize = () => {
    const ratio = drawingPixelRatio(window.devicePixelRatio);
    if (map.getPixelRatio() !== ratio) map.setPixelRatio(ratio);
  };
  window.addEventListener('resize', handleResize);
  map.once('remove', () => window.removeEventListener('resize', handleResize));
}
