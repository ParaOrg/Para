import { waitAfterRefusal } from '../published/refused';

interface TileAddress {
  z: number;
  x: number;
  y: number;
}

/** What a map error says of the tile it is about, when it is about one. */
export interface TileError {
  error?: { message?: string; status?: number };
  sourceId?: string;
  tile?: { tileID: { canonical: TileAddress } };
}

/** What asking again asks of the map. */
export interface Refreshed {
  once(type: 'remove', listener: () => void): unknown;
  getSource(id: string): { type: string } | undefined;
  refreshTiles(sourceId: string, tiles: TileAddress[]): void;
}

/**
 * Asks again for each basemap tile the tiles server refused (429), once its wait is over
 * (refused.ts). MapLibre itself leaves such a tile empty until the map is moved off it and back. One
 * refused again waits again, and one no longer in view is not asked for. What it returns is to be
 * told each map error.
 *
 * Vector tiles only: MapLibre draws a tile being refreshed as if it had something to draw, and a
 * raster tile that never came has no texture, so every frame would throw. For the same reason a
 * coarser tile standing in for a refused one steps aside while the request is out.
 */
export function refusedTiles(map: Refreshed): (e: TileError) => void {
  // One a tile: one left and come back to while it waits is refused again, and waits anew.
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  map.once('remove', () => timers.forEach((timer) => clearTimeout(timer)));
  return ({ error, sourceId, tile }) => {
    if (error?.status !== 429 || !sourceId || !tile) return;
    const { z, x, y } = tile.tileID.canonical;
    const key = `${sourceId}/${z}/${x}/${y}`;
    clearTimeout(timers.get(key));
    const timer = setTimeout(() => {
      timers.delete(key);
      // No source: gone with a design switched away from.
      if (map.getSource(sourceId)?.type === 'vector') map.refreshTiles(sourceId, [{ z, x, y }]);
    }, waitAfterRefusal());
    timers.set(key, timer);
  };
}
