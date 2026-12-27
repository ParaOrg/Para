import type { MapLibreMap } from 'maplibre-gl';

/*
 * A map has no style of its own while its WebGL context is lost, nor for a moment as one loads:
 * adding an image to it then throws, and a layer added goes to an empty style MapLibre makes for
 * it and then drops. With the context back, MapLibre brings back the style it lost, with the data
 * of that moment. So nothing is drawn till then, and what is drawn is drawn again on each style
 * that loads, from what it is by then.
 */

/** Every basemap has layers: none is no style, or one not loaded yet. */
const hasStyle = (map: MapLibreMap): boolean =>
  map.getLayersOrder().length > 0 && !map.getCanvas().getContext('webgl2')?.isContextLost();

/** Draws on the map now if it has a style, and again on each it loads, until told to stop. */
export function drawOnEachStyle(map: MapLibreMap, draw: () => void): () => void {
  const drawIfStyled = () => {
    if (hasStyle(map)) draw();
  };
  drawIfStyled();
  map.on('style.load', drawIfStyled);
  return () => {
    map.off('style.load', drawIfStyled);
  };
}

/** Does it now, or once the map has a style: what is taken off a map without one would come back. */
export function onceStyled(map: MapLibreMap, act: () => void): void {
  if (hasStyle(map)) {
    act();
    return;
  }
  const handleLoad = () => {
    if (!hasStyle(map)) return;
    map.off('style.load', handleLoad);
    act();
  };
  map.on('style.load', handleLoad);
}
