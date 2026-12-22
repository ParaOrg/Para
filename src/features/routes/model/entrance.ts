import type { Bound } from './rail-codes';
import { FERRY_LINES, type RailLine } from './routes';

/** A line whose stations have entrances to show: the three train lines and the ferry. */
export type EntranceLine = RailLine | (typeof FERRY_LINES)[number];

/** The way an entrance serves: trains of one bound, or both. */
export type EntranceWay = Bound | 'Both';

/** Whether the line is the ferry, whose entrances wear a boat in place of a way. */
export const isFerryLine = (line: EntranceLine): line is (typeof FERRY_LINES)[number] =>
  FERRY_LINES.some((ferry) => ferry === line);

/** An entrance in full words, for its sign's accessible name. */
export function entranceName(line: EntranceLine, way: EntranceWay): string {
  if (isFerryLine(line)) return 'Ferry station entrance';
  return way === 'Both' ? 'Entrance for both ways' : `${way} entrance`;
}
