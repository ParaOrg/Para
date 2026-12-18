import { lineLength, type LngLat } from '@/shared/utils/geo';

/*
 * The walk to a route opened from Routes near: from where the list was measured, the commuter or
 * the middle in sight, to the place the route is boarded. Worked out on the phone (ADR 0004).
 */

/** A walking pace of about 4.8 km/h, in metres a minute: the pace a walk's time is told at. */
export const WALK_M_PER_MIN = 80;

/**
 * The walk from `start` to `board`, where the route is boarded, as a line: the one place a walk
 * along the streets takes over. A straight line for now, as Para has no walking network yet.
 */
export function walkLine(start: LngLat, board: LngLat): LngLat[] {
  return [start, board];
}

/** Whole minutes to walk `line` at WALK_M_PER_MIN, and never under one. */
export function walkMinutes(line: readonly LngLat[]): number {
  return Math.max(1, Math.round(lineLength(line) / WALK_M_PER_MIN));
}

/** The walk's time in words, as the map shows it: "4 min walk". */
export function walkTimeWords(minutes: number): string {
  return `${minutes} min walk`;
}
