import { besideStretchesBy, type BesideStretch } from './beside-source';
import type { Hotspot } from './hotspots';
import type { Direction } from './routes';
import { besideStops } from './stops-along';

/**
 * A direction's beside stretches worked out by the rule itself (ADR 0013):
 * for the publish, which writes them into the line files, and the map-data
 * check, which holds the files to them. The public page reads the files.
 */
export function besideStretches(v: Direction, hotspots: readonly Hotspot[]): BesideStretch[] {
  return besideStretchesBy(besideStops, v, hotspots);
}
