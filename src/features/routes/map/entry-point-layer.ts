import type { GeoJSONSource, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { ENTRY_POINTS, entranceLineOf, entrancesFromZoom } from './entry-point-zoom';
import { LAYERS } from './layers';
import {
  ENTRANCE_SIGN_PIXEL_RATIO,
  entranceSignImageId,
  loadEntranceSignImage,
} from '../cards/entrance-sign-image';
import type { Direction } from '../model/direction-schema';
import { entranceOf, type Entrance } from '../model/entrance';
import type { Hotspot } from '../model/hotspots';
import { railBound } from '../model/rail-codes';

/*
 * The stations' entrances as signs on the map (Figma 5417:3877). A chunk of its own, fetched the
 * first time one is to show (use-entry-points-shown.ts).
 */

const SIGN_SIZES = [20, 24, 28] as const;
/** The zooms the sign grows at. MapLibre reads a layout's zoom by its tiles', which are whole. */
const USUAL_SIZE_ZOOM = 16;
const CLOSEST_SIZE_ZOOM = 18;
/** MapLibre's own ceiling for a layer: the entrances show all the way in. */
const LAYER_MAX_ZOOM = 24;

interface PlacedEntrance {
  entrance: Entrance;
  at: LngLat;
}

/**
 * The entrances to draw: every station's with no trip open; with a train's, its line's for the way
 * it goes and for both; with the ferry's, or a train's whose way cannot be read, all of its line's;
 * with a jeep's or a bus's, none.
 */
export function entrancesShown(
  hotspots: readonly Pick<Hotspot, 'line' | 'entryPoints'>[],
  trip: Direction | null,
): PlacedEntrance[] {
  const line = trip && entranceLineOf(trip);
  if (trip && line === null) return [];
  const bound = trip && railBound(trip);
  return hotspots
    .filter((hotspot) => line === null || hotspot.line === line)
    .flatMap((hotspot) =>
      (hotspot.entryPoints ?? []).flatMap((entryPoint) => {
        const entrance = entranceOf(hotspot.line, entryPoint.bound);
        if (!entrance) return [];
        const isShown = bound === null || entrance.way === 'Both' || entrance.way === bound;
        return isShown ? [{ entrance, at: entryPoint.at }] : [];
      }),
    );
}

function entranceFeatures(placed: readonly PlacedEntrance[]) {
  return {
    type: 'FeatureCollection' as const,
    features: placed.map(({ entrance, at }) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [...at] },
      properties: {
        line: entrance.line,
        way: entrance.way,
        sign20: entranceSignImageId(entrance, 20),
        sign24: entranceSignImageId(entrance, 24),
        sign28: entranceSignImageId(entrance, 28),
      },
    })),
  };
}

/**
 * Always drawn, over one another where they meet, so no entrance is silently missing; the
 * basemap's own names and places step aside for them.
 */
const ENTRANCE_LAYER = {
  id: ENTRY_POINTS.icon,
  type: 'symbol',
  source: ENTRY_POINTS.source,
  layout: {
    'icon-image': [
      'step',
      ['zoom'],
      ['get', 'sign20'],
      USUAL_SIZE_ZOOM,
      ['get', 'sign24'],
      CLOSEST_SIZE_ZOOM,
      ['get', 'sign28'],
    ],
    'icon-allow-overlap': true,
  },
} satisfies SymbolLayerSpecification;

/** The signs' pictures by their names on the map, each drawn once a page. */
const pictures = new Map<string, HTMLImageElement>();

function loadPictures(placed: readonly PlacedEntrance[]): Promise<void>[] {
  return placed.flatMap(({ entrance }) =>
    SIGN_SIZES.map(async (size) => {
      const id = entranceSignImageId(entrance, size);
      if (!pictures.has(id)) pictures.set(id, await loadEntranceSignImage(entrance, size));
    }),
  );
}

function addPicture(map: MapLibreMap, id: string): void {
  const picture = pictures.get(id);
  if (picture && !map.hasImage(id))
    map.addImage(id, picture, { pixelRatio: ENTRANCE_SIGN_PIXEL_RATIO });
}

/** The signs' layer, under the hotspots' names, and its pictures given again when a basemap switch loses them. */
function addEntranceLayer(map: MapLibreMap, minzoom: number): void {
  map.on('styleimagemissing', ({ id }) => addPicture(map, id));
  const names = LAYERS.hotspotsHintuanLabel;
  map.addLayer({ ...ENTRANCE_LAYER, minzoom }, map.getLayer(names) ? names : undefined);
}

/**
 * Draws on `map` the entrances of `hotspots` that show with `trip` open, or none, in place of
 * those drawn before, while `isWanted` still says so once their pictures are in. A GeoJSON source,
 * so a basemap switch carries it across (basemap.ts). It takes no taps: no tap asks its layer. A
 * failed picture rejects, to be asked again, once the rest replace the old, maybe the wrong way's.
 */
export async function showEntryPoints(
  map: MapLibreMap,
  hotspots: readonly Hotspot[],
  trip: Direction | null,
  isWanted: () => boolean,
): Promise<void> {
  const placed = entrancesShown(hotspots, trip);
  const loads = loadPictures(placed);
  await Promise.allSettled(loads);
  if (!isWanted()) return;
  const data = entranceFeatures(placed);
  const source = map.getSource<GeoJSONSource>(ENTRY_POINTS.source);
  if (source) source.setData(data);
  else map.addSource(ENTRY_POINTS.source, { type: 'geojson', data });
  for (const id of pictures.keys()) addPicture(map, id);
  const minzoom = entrancesFromZoom(trip);
  // A trip that shows none has nothing to draw at any zoom.
  if (minzoom === null) return;
  if (map.getLayer(ENTRY_POINTS.icon))
    map.setLayerZoomRange(ENTRY_POINTS.icon, minzoom, LAYER_MAX_ZOOM);
  else addEntranceLayer(map, minzoom);
  await Promise.all(loads);
}
