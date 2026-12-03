import { useEffect, useMemo, useState } from 'react';

import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';
import { directionName, routeName } from '@/features/routes/model/route-names';
import {
  isDrawn,
  isLoop as isLoopDirection,
  loopName,
  directionLine,
  type RouteRow,
  type TransportMode,
  type DirectionRow,
} from '@/features/routes/model/routes';
import { hintuansAlong } from '@/features/routes/model/stops-along';
import { loopRows, loopTimeline } from '@/features/routes/model/timeline';
import { haversine, joinSegments, type LngLat } from '@/shared/utils/geo';
import { noop } from '@/shared/utils/noop';

import { drawnTimeline } from './drawn-timeline';
import { lineOf } from '../data/live';
import { sharedMetres } from '../drawing/borrow';
import type { Drawing } from '../drawing/use-drawing';

/**
 * What the save panel knows about the line being saved, from the ends picked
 * and the drawing: which way round it runs, whether that is the slot's way,
 * whether its ends already make a route or clash with another's, what an
 * Extend shares with its parent, the names it will get, and the timeline a
 * save would give it.
 */
export function useSaveFacts({
  draw,
  existing,
  parent,
  slotReversed,
  hotspots,
  directions,
  head,
  tail,
  headId,
  tailId,
  via,
  mode,
  isLoop,
  signboard,
}: {
  draw: Pick<Drawing, 'borrow' | 'controlPoints' | 'segments'>;
  existing: DirectionRow | null;
  parent: RouteRow | null;
  slotReversed: boolean | null;
  hotspots: HotspotRow[];
  directions: DirectionRow[];
  head: HotspotRow | undefined;
  tail: HotspotRow | undefined;
  headId: string;
  tailId: string;
  via: string;
  /** The mode the panel has picked: a train's timeline lists only its stations. */
  mode: TransportMode;
  /** The line is an ikot: no ends, one direction, called by its signboard. */
  isLoop: boolean;
  signboard: string;
}) {
  const line = draw.controlPoints;
  /**
   * Which way round this line runs, read off the geometry: whichever end it
   * starts nearest to is the end it starts from. Only a guess, and only used
   * for a brand-new route — an existing direction, or a route's empty slot,
   * already knows.
   */
  const drawnReversed = useMemo(() => {
    if (!head || !tail || line.length === 0) return null;
    return haversine(line[0], tail.point.coordinates) < haversine(line[0], head.point.coordinates);
  }, [head, tail, line]);
  // An ikot has one direction, the way it was drawn.
  const reversed = isLoop
    ? false
    : existing
      ? existing.reversed
      : (slotReversed ?? drawnReversed ?? false);
  // The slot says "SM Fairview → Tala" but the line starts at Tala: drawn the
  // wrong way round, or drawn as the outbound again. Say so; do not block —
  // a line can honestly begin nearer the far end than the near one.
  const wrongWayRound =
    !existing && slotReversed !== null && drawnReversed !== null && drawnReversed !== slotReversed;

  // A new route whose ends already make a route: the save fills that route's
  // empty slot, or is refused when the direction is drawn (routesWrite).
  const sameEnds = useMemo(() => {
    if (isLoop || parent || !headId || !tailId) return null;
    const v = directions.find(
      (x) =>
        x.route.headHotspotId === headId &&
        x.route.tailHotspotId === tailId &&
        (x.route.via ?? '') === via.trim() &&
        x.reversed === reversed,
    );
    return v ? { name: v.route.name, drawn: isDrawn(v) } : null;
  }, [isLoop, parent, headId, tailId, via, reversed, directions]);

  // Edit route, the ends changed: onto another route's (refused, as the
  // database would), or turned round (a direction's way round is kept
  // against its route's head, so a swap would mislabel both lines).
  const endsTaken = useMemo(() => {
    if (isLoop || !existing || !headId || !tailId) return false;
    return directions.some(
      (x) =>
        x.routeId !== existing.routeId &&
        x.route.headHotspotId === headId &&
        x.route.tailHotspotId === tailId &&
        (x.route.via ?? '') === via.trim(),
    );
  }, [isLoop, existing, headId, tailId, via, directions]);
  // By place, as the pickers choose: another box of the same place is the
  // same end.
  const headNow = existing
    ? hotspots.find((s) => s.id === existing.route.headHotspotId)
    : undefined;
  const tailNow = existing
    ? hotspots.find((s) => s.id === existing.route.tailHotspotId)
    : undefined;
  const turnedRound =
    !!existing &&
    !!head &&
    !!tail &&
    !!headNow &&
    !!tailNow &&
    placeKey(head) === placeKey(tailNow) &&
    placeKey(tail) === placeKey(headNow);

  // What an Extend borrowed: measured on the line as it is now, so a borrowed
  // point dragged away or undone is counted as it really is.
  const borrowFromId = draw.borrow?.directionId ?? existing?.borrowedFrom ?? null;
  const borrowPart = draw.borrow?.part ?? existing?.borrowedPart ?? null;
  const borrowParent = borrowFromId
    ? (directions.find((v) => v.id === borrowFromId) ?? null)
    : null;
  // The parent's full line: the list holds its overview (0009), which is the
  // same road but not the same points.
  const [parentFull, setParentFull] = useState<{ id: string; line: LngLat[] } | null>(null);
  useEffect(() => {
    if (!borrowFromId) return;
    let live = true;
    lineOf(borrowFromId).then((l) => {
      if (live && l) setParentFull({ id: borrowFromId, line: l.coordinates });
    }, noop);
    return () => {
      live = false;
    };
  }, [borrowFromId]);
  /** How much of this line runs on the parent's line. */
  const borrowedOn = (parentLine: LngLat[]) => {
    if (!borrowPart) return 0;
    const line = joinSegments(draw.segments);
    // Either way round: a line followed from a right-click is copied in the
    // jeep's order, which is the other way when its parent was stored from
    // the far end.
    return Math.max(
      sharedMetres(line, parentLine, borrowPart),
      sharedMetres(line, [...parentLine].reverse(), borrowPart),
    );
  };
  // What the panel shows while the parent's full line is on its way: its
  // overview's figure. The save measures on the full line (borrowedForSave).
  const borrowedM = useMemo(() => {
    if (!borrowParent || !borrowPart) return 0;
    return borrowedOn(
      parentFull?.id === borrowParent.id ? parentFull.line : directionLine(borrowParent),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- measured again as the drawing or the parent's full line changes; borrowedOn reads nothing else that changes
  }, [borrowParent, borrowPart, draw.segments, parentFull]);
  /**
   * The borrow as a save writes it: on the parent's full line, never its
   * overview (0009), read now if it has not come — on an overview a shared
   * stretch reads as none, and the save would forget where the line came from.
   */
  const borrowedForSave = async (): Promise<number> => {
    if (!borrowParent || !borrowPart || parentFull?.id === borrowParent.id) return borrowedM;
    const full = await lineOf(borrowParent.id);
    return full ? borrowedOn(full.coordinates) : 0;
  };

  const name = isLoop
    ? loopName(signboard, via)
    : head && tail
      ? routeName(hotspotLabel(head), hotspotLabel(tail), via)
      : '';
  const direction =
    !isLoop && head && tail ? directionName(hotspotLabel(head), hotspotLabel(tail), reversed) : '';
  // The line a train runs is its route's (routeCode); a new route has none yet.
  const routeCode = (existing?.route ?? parent)?.routeCode ?? null;
  // The snapped geometry, not the control points: a box between two clicks
  // still counts, and this is the line the save will check.
  const loopFacts = useMemo(() => {
    const line = joinSegments(draw.segments);
    const along = hintuansAlong(line, hotspots, { mode, routeCode, isLoop: true }, undefined).map(
      (a) => a.hotspot,
    );
    const rows = loopRows(along);
    // A place met twice on the way round is listed once, at its first pass.
    const seen = new Set<string>();
    const twice = new Set<string>();
    for (const s of along.filter((a, i) => i === 0 || placeKey(a) !== placeKey(along[i - 1]))) {
      const key = placeKey(s);
      if (seen.has(key)) twice.add(hotspotLabel(s));
      seen.add(key);
    }
    return {
      // The trip leaves from the first place drawn; picking another start is the commuter's.
      timeline: { ...loopTimeline(along), before: [], after: [] },
      placesCount: rows.length,
      placesPassedTwice: [...twice],
      gapM: line.length >= 2 ? haversine(line[0], line[line.length - 1]) : 0,
    };
  }, [draw.segments, hotspots, mode, routeCode]);
  // A loop's name is its signboard: another ikot with the same one (folded as
  // the unique index folds it) and the same via is taken. This ikot itself is not.
  const signboardTaken = useMemo(() => {
    if (!isLoop) return false;
    const fold = (text: string | null | undefined) => (text ?? '').trim().toLowerCase();
    return directions.some(
      (x) =>
        isLoopDirection(x) &&
        x.routeId !== (existing?.routeId ?? parent?.id ?? null) &&
        fold(x.route.signboard) === fold(signboard) &&
        fold(x.route.via) === fold(via),
    );
  }, [isLoop, directions, existing, parent, signboard, via]);
  const preview = useMemo(() => {
    if (isLoop) return loopFacts.timeline;
    const line = joinSegments(draw.segments);
    const ends = reversed ? { from: tail, to: head } : { from: head, to: tail };
    const along = hintuansAlong(line, hotspots, { mode, routeCode }, ends).map((a) => a.hotspot);
    return drawnTimeline([head, tail], reversed, along, line, hotspots, { mode, routeCode });
  }, [isLoop, loopFacts, head, tail, reversed, draw.segments, hotspots, mode, routeCode]);

  return {
    reversed,
    wrongWayRound,
    sameEnds,
    endsTaken,
    turnedRound,
    borrowParent,
    borrowPart,
    borrowedM,
    borrowedForSave,
    name,
    direction,
    preview,
    loopGapM: loopFacts.gapM,
    loopPlacesCount: loopFacts.placesCount,
    placesPassedTwice: loopFacts.placesPassedTwice,
    signboardTaken,
  };
}
