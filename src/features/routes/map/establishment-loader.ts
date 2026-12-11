import type { BackgroundLayerSpecification, MapLibreMap } from 'maplibre-gl';

import type * as Establishments from './establishment-drawing';

/*
 * The establishments' part of the page's opening code, and all of it: a marker layer and two
 * listeners. Everything else, the layers (establishments.ts), their kinds and colours
 * (establishment-kinds.ts) and the markers' glyphs (establishment-images.ts), is one chunk of its
 * own, fetched the first time a design shows them: establishment-drawing.ts is its one way in.
 */

/**
 * Where the establishments go, and the sign that they are wanted: a design whose Location Labels
 * are shown carries it last among its layers (withLocationLabels), drawing nothing itself.
 */
export const ESTABLISHMENT_ANCHOR: BackgroundLayerSpecification = {
  id: 'establishments',
  type: 'background',
  layout: { visibility: 'none' },
};

/** The map image of an establishment's marker, drawn on demand: this, and its glyph's name. */
export const ESTABLISHMENT_IMAGE_PREFIX = 'establishment-';

/** What a map draws among its establishments beyond the places themselves. */
export interface EstablishmentsDrawn {
  /** OpenStreetMap's terminals as markers (terminal-markers.ts). */
  hasTerminalMarkers: boolean;
  /**
   * Where every place starts, the chunk fetched only from there: the public map's, with its hintuans
   * (NAMES_FROM, 500 m on the scale bar). Without it, each layer from its own zoom.
   */
  fromZoom?: number;
}

/**
 * Where the chunk is fetched and its layers added: a zoom under the lowest any of them shows at,
 * the landmarks' city zoom (LANDMARK_MIN_ZOOM, 11), so they are in by the time the map gets there.
 * The public map waits for its own `fromZoom` (EstablishmentsDrawn), closer in than it opens: its
 * opening asks for none of the chunk, the terminals' and landmarks' files or the layers' main-thread
 * work (.scratch/commuter-load/report.md, fix 3). first-screen-test holds it under every layer's zoom.
 */
export const ESTABLISHMENTS_NEAR_ZOOM = 10;

/**
 * Draws the establishments once a style that wants them arrives and the map is near their zooms
 * (ESTABLISHMENTS_NEAR_ZOOM, or the map's own `fromZoom`), as the page opens, at the first zoom in or after a switch, and each
 * marker the first time the map asks for it. MapLibre lays the waiting places out again once their
 * image arrives. Once per map.
 */
export function drawEstablishments(map: MapLibreMap, drawn: EstablishmentsDrawn): void {
  const later = (draw: (chunk: typeof Establishments) => void) =>
    import('./establishment-drawing')
      .then(draw)
      .catch((error: unknown) => console.warn('The map could not draw its places.', error));
  const addLayers = () => {
    if (map.getLayer(ESTABLISHMENT_ANCHOR.id))
      later((chunk) => chunk.addEstablishmentLayers(map, drawn));
  };
  // Once near, always near: a style that comes later is drawn at once, at any zoom.
  let isNear = false;
  const handleZoom = () => {
    if (map.getZoom() < (drawn.fromZoom ?? ESTABLISHMENTS_NEAR_ZOOM)) return;
    isNear = true;
    map.off('zoom', handleZoom);
    addLayers();
  };
  map.on('zoom', handleZoom);
  map.on('styledata', () => {
    if (isNear) addLayers();
    else handleZoom();
  });
  map.on('styleimagemissing', ({ id }: { id: string }) => {
    if (id.startsWith(ESTABLISHMENT_IMAGE_PREFIX))
      later((chunk) => chunk.addEstablishmentImage(map, id));
  });
}
