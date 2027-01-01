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
  getSource(id: string): unknown;
  refreshTiles(sourceId: string, tiles: TileAddress[]): void;
}

/**
 * Asks again for the basemap tiles the tiles server refused (429). MapLibre itself leaves such a tile
 * empty until the map is moved off it and back. They are asked for together, a minute after the
 * first refusal (refused.ts); one refused again waits again, and one no longer in view is not asked
 * for. What it returns is to be told each map error.
 */
export function refusedTiles(map: Refreshed): (e: TileError) => void {
  let refused = new Map<string, TileAddress[]>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  map.once('remove', () => clearTimeout(timer));
  const askAgain = () => {
    const now = refused;
    refused = new Map();
    timer = undefined;
    for (const [sourceId, tiles] of now) {
      // Gone with a design switched away from.
      if (map.getSource(sourceId)) map.refreshTiles(sourceId, tiles);
    }
  };
  return ({ error, sourceId, tile }) => {
    if (error?.status !== 429 || !sourceId || !tile) return;
    const { z, x, y } = tile.tileID.canonical;
    refused.set(sourceId, [...(refused.get(sourceId) ?? []), { z, x, y }]);
    timer ??= setTimeout(askAgain, waitAfterRefusal());
  };
}
