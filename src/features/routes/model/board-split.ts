import { lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { loopFrom, rideCut, travelLine } from './ride';
import { isLoop, type Direction } from './routes';

/** A direction's line split where a commuter boards it, in the order the jeep goes. */
export interface BoardSplit {
  /** Where on the line it is boarded. */
  at: LngLat;
  /** From there to where the direction goes; on a loop, the whole way round to there again. */
  ahead: LngLat[];
  /** From where the direction leaves to there; nothing on a loop, which comes round again. */
  behind: LngLat[];
}

/**
 * `v`'s line split at the place `hotspotId` is a box of: at the place's dot, as a ride picked there
 * starts (rideCut), or at the point of the line nearest the place when the line passes none of its
 * boxes (Vice Versa's direction on another street). Null when there is no such place or no line.
 */
export function boardSplit(
  v: Direction,
  hotspots: readonly Hotspot[],
  hotspotId: string,
): BoardSplit | null {
  const line = travelLine(v, hotspots);
  const board = hotspots.find((s) => s.id === hotspotId);
  if (!board || line.length < 2) return null;
  const metres =
    rideCut(v, hotspots, hotspotId)?.metres ?? metresAlong(line, board.point.coordinates);
  if (isLoop(v)) {
    const round = loopFrom(line, metres);
    return { at: round[0], ahead: round, behind: [] };
  }
  const ahead = sliceLine(line, metres, lineLength(line));
  const behind = sliceLine(line, 0, metres);
  return { at: ahead.length > 0 ? ahead[0] : line[line.length - 1], ahead, behind };
}
