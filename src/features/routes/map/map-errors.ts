import { refusedTiles, type Refreshed, type TileError } from './refused-tiles';

/** What watching asks of the map: MapView hands its own. */
interface Erring extends Refreshed {
  on(type: 'error', listener: (e: TileError) => void): unknown;
  once(type: 'style.load' | 'remove', listener: () => void): unknown;
}

interface MapErrors {
  /** The opening's fallback (basemap-failover.ts): whether it took the error on. */
  fallBack: (message: string) => boolean;
  /** The map's style failed: the failure box says so. */
  onFailure: (message: string) => void;
}

/**
 * What an error on the map means. Before its first style is in, it can only be the style's own
 * (MapLibre loads the sprite, the glyphs and every source's tiles from a style that has come):
 * the opening may fall back to OpenFreeMap; otherwise the map failed. After that it is a tile,
 * glyph or sprite of the basemap that did not arrive: offline, a place never viewed before, a
 * passing hiccup. Only the console hears it; a map that never draws fails by time instead
 * (map-load-state.ts), not on one passing error. A tile the server refused for now is asked for
 * again later (refused-tiles.ts).
 */
export function watchMapErrors(map: Erring, { fallBack, onFailure }: MapErrors): void {
  let hasStyle = false;
  const noteRefused = refusedTiles(map);
  map.once('style.load', () => {
    hasStyle = true;
  });
  map.on('error', (e) => {
    noteRefused(e);
    const message = e.error?.message ?? 'unknown map error';
    if (hasStyle) {
      console.warn('[map]', message);
      return;
    }
    if (fallBack(message)) return;
    console.error('[map]', message, e);
    onFailure(message);
  });
}
