import type { MapLibreMap } from 'maplibre-gl';

import { tierBasemapNames } from './basemap-names';
import { drawEstablishmentExtras } from './establishment-extra';
import { addEstablishmentImage } from './establishment-images';
import { EXTRA_KIND_GLYPH, establishmentImageOf } from './establishment-kinds';
import type { EstablishmentsDrawn } from './establishment-loader';
import { OVERTURE_GLYPHS, drawOverturePlaces } from './establishment-overture';
import { addEstablishmentLayers as addBasemapEstablishments } from './establishments';
import { drawLandmarks, startLandmarksAt } from './landmark-markers';
import { drawTerminals } from './terminal-markers';

/*
 * The establishments' chunk, by its one way in (establishment-loader.ts): their layers and their
 * markers, fetched together the first time a design shows them.
 */
export { addEstablishmentImage };

/**
 * Everything a style that wants the establishments gets: the basemap's own places as markers
 * (establishments.ts), the places its tiles lack, from Para's files (establishment-extra.ts), and
 * Overture's under them (establishment-overture.ts), and OpenStreetMap's terminals over them all
 * (terminal-markers.ts) where `drawn` asks for them; and the big places named from city zoom
 * (landmark-markers.ts). The cell layers' markers go on the map before their layers do. The
 * design's own place and road names are put in their tiers first (basemap-names.ts).
 */
export function addEstablishmentLayers(map: MapLibreMap, drawn: EstablishmentsDrawn): void {
  tierBasemapNames(map);
  addBasemapEstablishments(map);
  for (const glyph of [...Object.values(EXTRA_KIND_GLYPH), ...OVERTURE_GLYPHS])
    addEstablishmentImage(map, establishmentImageOf(glyph));
  drawEstablishmentExtras(map);
  drawOverturePlaces(map);
  if (drawn.hasTerminalMarkers) drawTerminals(map);
  // Unlike the terminals' markers, landmarks draw in the studio too, on purpose.
  drawLandmarks(map);
  // The one layer showing farther out than the public map's places start (landmarks, from z11).
  if (drawn.fromZoom !== undefined) startLandmarksAt(map, drawn.fromZoom);
}
