import type {
  LayerSpecification,
  MapLibreMap,
  StyleSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';
import * as z from 'zod/mini';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { basemapStyleUrl } from '@/shared/config/basemap-host';
import { basemapHost } from '@/shared/config/env';

import { dressingsInTime, loadDressings, withLazyDressing } from './dressings-loader';
import { BASEMAP_STORAGE_KEY, takeEarlyStyle } from './early-style';
import { withLocationLabels } from './location-labels';
import { inMapFonts } from './map-fonts';
import { monochromeStyle } from './monochrome';
import { PHOTO_LAYER } from './photo-ground';
import { maskedStyle } from './station-mask';
import { leaveTerrain, terrainStyle } from './terrain';

/**
 * The basemap designs a commuter can choose between: Monochrome, Coloured and
 * Dark (the ids `positron`, `liberty` and `fiord`). All of them are
 * OpenFreeMap's styles (Positron, Liberty, Fiord) over the same tiles, sprite and glyphs, so a
 * switch fetches one small style file and nothing a phone has cached is wasted. They are read from
 * the configured basemap host (shared/config/env.ts): Para's own tiles server, which serves the
 * same three styles pointed at its tiles, or OpenFreeMap itself.
 *
 * Monochrome is the default: Positron, as detailed as its tiles allow and
 * still only grays, so the routes and hotspots painted on top carry all the
 * colour (monochrome.ts). Coloured is Liberty in Apple Maps' light palette, the
 * rest of it muted so the routes still carry the strongest colour
 * (daylight.ts). Fiord, dark blue-gray, is for night.
 *
 * Warm, Satellite and Terrain are the studio's only: the studio adds them to these
 * (features/studio), so Warm's palette and the hosts of the photo and of the elevation never
 * reach the public page.
 */
export interface Basemap {
  /** What the device remembers; the studio's designs bring ids of their own. */
  id: string;
  label: string;
  url: string;
  /** What is done to the style before it is drawn (see `dressed`). Pure: its input is left alone. */
  dressing?: (style: StyleSpecification) => StyleSpecification;
  /** A photo of the ground in place of Positron's drawing (see `satelliteStyle`). */
  imagery?: Imagery;
  /** The ground's shape under the design: its slopes shaded, raised when tilted (terrain.ts). */
  elevation?: Elevation;
  /**
   * On a page's default design, where the page keeps the one picked: a key of its own (the
   * studio's). The public pages have none and share BASEMAP_STORAGE_KEY.
   */
  storageKey?: string;
}

export interface Elevation {
  /** Terrarium-encoded elevation tiles, with `{z}`, `{x}` and `{y}`. */
  tiles: string;
  /** The deepest zoom the tiles go to; MapLibre stretches the last beyond it. */
  maxzoom: number;
  /** The credit its provider asks for, shown in the map's attribution. */
  attribution: string;
}

export interface Imagery {
  /** The photo's tile address, with `{z}`, `{x}` and `{y}`. */
  tiles: string;
  /** The credit its provider asks for, shown in the map's attribution. */
  attribution: string;
  /** Positron's labels over the photo, or none at all. */
  isLabelled: boolean;
}

// The id stays `positron` so a device that stored it, or nothing at all, keeps the
// default. An id that is no longer offered falls back to the default (readBasemap).
export const MONOCHROME = {
  id: 'positron',
  label: 'Monochrome',
  url: basemapStyleUrl(basemapHost, 'positron'),
  /** Monochrome's detail on Positron (monochrome.ts), its names in their label tiers. */
  dressing: (style) => withLazyDressing('monochromeNames', monochromeStyle(style)),
} satisfies Basemap;
export const COLOUR: Basemap = {
  id: 'liberty',
  label: 'Coloured',
  url: basemapStyleUrl(basemapHost, 'liberty'),
  /** Liberty in Apple Maps' light palette (daylight.ts). */
  dressing: (style) => withLazyDressing('daylight', style),
};
const FIORD: Basemap = {
  id: 'fiord',
  label: 'Dark',
  url: basemapStyleUrl(basemapHost, 'fiord'),
};

/** The public map's designs and the contributor page's, their default first. */
export const BASEMAPS: readonly Basemap[] = [MONOCHROME, COLOUR, FIORD];

/** Where a page that offers `offered` keeps the design picked on it. */
const keyOf = ([{ storageKey = BASEMAP_STORAGE_KEY }]: readonly Basemap[]): string => storageKey;

/** The remembered design among `offered`, else the page's default: the first it offers. */
export function readBasemap(offered: readonly Basemap[]): Basemap {
  try {
    const id = localStorage.getItem(keyOf(offered));
    return offered.find((b) => b.id === id) ?? offered[0];
  } catch {
    return offered[0];
  }
}

/**
 * Remembers `b`, picked on a page that offers `offered`. The public pages keep nothing for
 * Monochrome, their default; the studio, whose default is another, writes every pick down, so its
 * key is never empty again (startStudioBasemap).
 */
export function rememberBasemap(b: Basemap, offered: readonly Basemap[]): void {
  try {
    if (b === offered[0] && b === MONOCHROME) localStorage.removeItem(BASEMAP_STORAGE_KEY);
    else localStorage.setItem(keyOf(offered), b.id);
  } catch {
    // Private mode or blocked storage: the choice lasts for this page only.
  }
}

// ------------------------------------------------------------- the photo

const IMAGERY_LAYER: LayerSpecification = { id: PHOTO_LAYER, type: 'raster', source: 'imagery' };

/** A Positron label made to read on a photo: white, on a dark halo. */
const onPhoto = (l: SymbolLayerSpecification): SymbolLayerSpecification => ({
  ...l,
  paint: {
    ...l.paint,
    'text-color': MAP_PAINT['Paint/basemap-photo-label'],
    'text-halo-color': MAP_PAINT['Paint/basemap-photo-halo'],
    'text-halo-width': 1.5,
    'text-halo-blur': 0.5,
  },
});

/**
 * Positron with the photo in place of its drawing. Its symbol layers are its
 * labels; everything else (ground, water, roads, buildings) the photo shows
 * already. Unlabelled keeps no label at all. Pure: the input is left alone.
 */
function satelliteStyle(style: StyleSpecification, imagery: Imagery): StyleSpecification {
  const labels = imagery.isLabelled
    ? style.layers.filter((l): l is SymbolLayerSpecification => l.type === 'symbol').map(onPhoto)
    : [];
  return {
    ...style,
    sources: {
      ...style.sources,
      imagery: {
        type: 'raster',
        tiles: [imagery.tiles],
        tileSize: 256,
        maxzoom: 19,
        attribution: imagery.attribution,
      },
    },
    layers: [IMAGERY_LAYER, ...labels],
  };
}

/** A fetched style with its design's photo, dressing and hills, every name in Livvic. */
function dressed(b: Basemap, style: StyleSpecification): StyleSpecification {
  if (b.imagery) return satelliteStyle(inMapFonts(style), b.imagery);
  const drawn = inMapFonts(b.dressing ? b.dressing(style) : style);
  return b.elevation ? terrainStyle(drawn, b.elevation) : drawn;
}

/**
 * What makes a fetched file a style worth dressing: MapLibre's version 8, with its sources and
 * layers. The dressings rewrite its layers; anything else goes by its URL, as a failed fetch does.
 */
const styleOutlineSchema = z.looseObject({
  version: z.literal(8),
  sources: z.record(z.string(), z.unknown()),
  layers: z.array(z.unknown()),
});

export function isStyle(raw: unknown): raw is StyleSpecification {
  return styleOutlineSchema.safeParse(raw).success;
}

/**
 * What to build a map with. `Map` takes a style URL or a style object and has no transform hook,
 * so a design with something to add (`dressed`, or its labels hidden: location-labels.ts) fetches
 * its style here and is dressed before the map exists — one request, the same one MapLibre would
 * have made, and no plain-gray flash first; on the public map, the one index.html made
 * (early-style.ts). The dressings are waited for beside it (dressingsInTime); the contributor page
 * only starts them (`shouldWaitForDressings`). If the fetch fails, or brings no style (isStyle),
 * the plain URL goes in instead, and MapLibre's own error path reports what it can.
 */
export async function initialStyle(
  b: Basemap,
  areLabelsShown: boolean,
  shouldWaitForDressings = true,
): Promise<StyleSpecification | string> {
  try {
    const [style]: unknown[] = await Promise.all([
      takeEarlyStyle(b.url) ?? fetch(b.url).then((r) => (r.ok ? r.json() : undefined)),
      shouldWaitForDressings ? dressingsInTime() : void loadDressings(),
    ]);
    return isStyle(style) ? styleToDraw(b, style, areLabelsShown) : b.url;
  } catch {
    return b.url;
  }
}

/**
 * A fetched style as the map draws `b`: dressed, its labels shown or hidden. For a page that makes
 * its own (MapView's `makeStyle`: the contributor app's, with its copies).
 */
export function styleToDraw(
  b: Basemap,
  style: StyleSpecification,
  areLabelsShown: boolean,
): StyleSpecification {
  return withLocationLabels(dressed(b, style), areLabelsShown);
}

// -------------------------------------------------------------- the switch

/**
 * The hook MapLibre runs once a style has arrived and before it is committed.
 *
 * Two jobs. First, dress the design (`dressed`). Second, carry our own drawing across: `setStyle`
 * replaces the whole style, sources and layers included, which would silently drop the routes, the
 * hotspots and a half-drawn line. Ours are exactly the GeoJSON sources (the basemaps use vector and
 * raster only) and the layers drawn from them. They go on top, in the order they had, so
 * casing-under-line and draw-above-saved still hold. The route and hotspot hooks never notice. The
 * places drawn among the establishments (the pawnshops, Overture's, the terminals) go back to their
 * place among them once those are added again (establishments.ts, TIERS).
 */
function styleTransform(b: Basemap, map: MapLibreMap, areLabelsShown: boolean) {
  return (
    previous: StyleSpecification | undefined,
    next: StyleSpecification,
  ): StyleSpecification => {
    // The basemap's stations near ours stay hidden on the new one (station-mask.ts), and its
    // labels as the device chose (location-labels.ts), before ours join it.
    const styled = withLocationLabels(maskedStyle(dressed(b, next), map), areLabelsShown);
    if (!previous) return styled;
    const ours = Object.fromEntries(
      Object.entries(previous.sources).filter(([, s]) => s.type === 'geojson'),
    );
    const ourLayers = previous.layers.filter((l) => 'source' in l && l.source in ours);
    // Our lines and fills go under the new style's labels — a road painted
    // blue still shows its name — and our own symbols (labels, arrows) on top.
    const firstLabel = styled.layers.findIndex((l) => l.type === 'symbol');
    const cut = firstLabel < 0 ? styled.layers.length : firstLabel;
    const ourMarks = ourLayers.filter((l) => l.type !== 'symbol');
    const ourSymbols = ourLayers.filter((l) => l.type === 'symbol');
    return {
      ...styled,
      sources: { ...styled.sources, ...ours },
      layers: [
        ...styled.layers.slice(0, cut),
        ...ourMarks,
        ...styled.layers.slice(cut),
        ...ourSymbols,
      ],
    };
  };
}

/**
 * Swap the basemap under everything drawn on it, its labels shown or hidden; the same design
 * again only shows or hides them, as setStyle's diff changes no more than that. The new style is
 * not checked against the spec as a whole: setStyle takes the map's `validateStyle: false`
 * (map-view.tsx) as its default, so no option is passed here.
 */
export function applyBasemap(map: MapLibreMap, b: Basemap, areLabelsShown: boolean): void {
  leaveTerrain(map, b);
  map.setStyle(b.url, { transformStyle: styleTransform(b, map, areLabelsShown) });
}
