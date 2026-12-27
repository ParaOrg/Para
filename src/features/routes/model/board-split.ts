import { lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { nearestPlace } from './lines-near';
import { loopFrom, rideCut, travelLine } from './ride';
import { directionEndHotspots, isLoop, type Direction } from './routes';
import { stopsAnywhere } from './stops-anywhere';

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
 * How near a line's end its nearest point may come and still be boarded there: about a hotspot's
 * box. Nearer, a commuter would board where the direction goes, which no one does.
 */
export const LINE_END_M = 60;

/** Where a route opened from Routes near is boarded: its line split there, and the place, if one. */
export interface FromYouBoard extends BoardSplit {
  /** The place to board; null where a route that stops anywhere is flagged down on the road. */
  place: Hotspot | null;
}

/**
 * Where a commuter coming from `start` boards `v` (a route opened from Routes near). A route that
 * stops anywhere (stopsAnywhere) at the point of its line nearest them, unless that is at the
 * line's end (atLineEnd); any other, or that one then, at the nearest of `boarding`, the places
 * `v` boards at (placesBoarding). Null with no line, or nowhere to board.
 */
export function fromYouBoard(
  v: Direction,
  hotspots: readonly Hotspot[],
  start: LngLat,
  boarding: readonly string[],
): FromYouBoard | null {
  if (stopsAnywhere(v)) {
    const onTheRoad = nearestSplit(v, hotspots, start);
    if (onTheRoad && !atLineEnd(v, onTheRoad)) return { ...onTheRoad, place: null };
  }
  const place = nearestPlace(start, boarding, new Map(hotspots.map((h) => [h.id, h])));
  const split = place && boardSplit(v, hotspots, place.id);
  return place && split ? { ...split, place } : null;
}

/** Whether a split of `v` leaves next to nothing ahead: at or past where a non-loop goes. */
export function atLineEnd(v: Direction, split: BoardSplit): boolean {
  return !isLoop(v) && lineLength(split.ahead) < LINE_END_M;
}

/**
 * The places `v` is boarded at, of `along`, those it passes (useSavedHotspots' hotspotsAlong): its
 * own start too, never the place it goes to, where riders get off (as boardingPlaces).
 */
export function placesBoarding(v: Direction, along: readonly Hotspot[]): string[] {
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const ids = new Set(along.map((h) => h.id));
  if (fromHotspot) ids.add(fromHotspot);
  if (toHotspot && !isLoop(v)) ids.delete(toHotspot);
  return [...ids];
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
  return splitAt(v, line, metres);
}

/** `v`'s line split at its point nearest `near`; null with no line. */
export function nearestSplit(
  v: Direction,
  hotspots: readonly Hotspot[],
  near: LngLat,
): BoardSplit | null {
  const line = travelLine(v, hotspots);
  return line.length < 2 ? null : splitAt(v, line, metresAlong(line, near));
}

function splitAt(v: Direction, line: readonly LngLat[], metres: number): BoardSplit {
  if (isLoop(v)) {
    const round = loopFrom(line, metres);
    return { at: round[0], ahead: round, behind: [] };
  }
  const ahead = sliceLine(line, metres, lineLength(line));
  const behind = sliceLine(line, 0, metres);
  return { at: ahead.length > 0 ? ahead[0] : line[line.length - 1], ahead, behind };
}
