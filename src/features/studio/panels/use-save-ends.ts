import { useMemo, useRef, useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow, RouteRow } from '@/features/routes/model/routes';

import { boxOfChoice, choiceOfBox } from './end-choices';
import { lineEnds, type LineEnd } from './line-ends';
import { NEW_PLACE_KEY } from './place-picker';
import { boxFor, groupPlaces, placeOfBox } from './places';
import type { Drawing } from '../drawing/use-drawing';

/** An end of the line in travel order: where its jeeps leave from, and where they arrive. */
export type EndKind = 'start' | 'end';

/** The parts of a drawing its ends are read from and picked in. */
export type LineWithEnds = Pick<Drawing, 'controlPoints' | 'pickedEnds' | 'pickEnd'>;

interface UseSaveEndsOptions {
  draw: LineWithEnds;
  /** Every saved hotspot. */
  savedHotspots: HotspotRow[];
  /** The direction being edited, if this is an edit. */
  existing: DirectionRow | null;
  /** The route the line belongs to: the edited one's, or the parent of a return trip. */
  parent: RouteRow | null;
  /** Which way round the direction runs, when the route says. */
  isReversed: boolean;
  /** The line was laid out whole (useRouteStarts). */
  isWhole: boolean;
  /** The line is an ikot's, which has no ends to pick. */
  isLoop: boolean;
  directions: DirectionRow[];
  /** Hears of a place made from the pickers, so the map's own list is read again. */
  onPlaceSaved?: () => void;
}

/**
 * The save panel's two ends: the places to pick from (the saved ones and any made here), the box
 * at each end, and the form that makes a new place for one of them.
 *
 * An editor picks an end by where the line starts and ends (A and B); the save writes the route's
 * head and tail, its Origin and Destination, which the way back turns round. Both are said here.
 * The ends are the route's: a return trip takes them as they are, and Edit route starts from
 * them. A new route's are guessed from where the line starts and finishes now, so they follow the
 * line while it is drawn beside the open form, until the editor picks one by hand
 * (line-ends.ts). A pick belongs to the drawing (use-picked-ends.ts), so Reverse takes it along.
 */
export function useSaveEnds({
  draw,
  savedHotspots,
  existing,
  parent,
  isReversed,
  isWhole,
  isLoop,
  directions,
  onPlaceSaved,
}: UseSaveEndsOptions) {
  const { controlPoints: line, pickedEnds, pickEnd } = draw;
  // The places made here, kept beside the saved ones until the map's list has them.
  const [made, setMade] = useState<HotspotRow[]>([]);
  const hotspots = useMemo(
    () => [...savedHotspots, ...made.filter((m) => !savedHotspots.some((s) => s.id === m.id))],
    [savedHotspots, made],
  );
  const [making, setMaking] = useState<EndKind | null>(null);
  // What each end is picked by: its row's select on the points list, its field among the details.
  const startSelect = useRef<HTMLElement>(null);
  const endSelect = useRef<HTMLElement>(null);
  const places = useMemo(() => groupPlaces(hotspots), [hotspots]);
  const ends = lineEnds({
    places,
    hotspots,
    directions,
    line,
    picked: pickedEnds,
    route: parent,
    isReversed,
    isEdit: existing !== null,
    isWhole,
    isLoop,
  });

  /** An end with what its picker shows: the picked box's line, a terminal's own when several. */
  const withChoice = (end: LineEnd) => {
    const place = placeOfBox(places, end.boxId);
    return { ...end, place, choice: choiceOfBox(place, end.boxId) };
  };
  const start = withChoice(ends.start);
  const end = withChoice(ends.end);
  const [head, tail] = ends.isFromTail ? [end, start] : [start, end];

  const pickChoice = (kind: EndKind, choice: string) => {
    if (choice === NEW_PLACE_KEY) setMaking(kind);
    else pickEnd(kind, boxOfChoice(places, choice, ends[kind].at));
  };

  /** Back to the picker that asked for the form. */
  const closeMaking = () => {
    const picker = making === 'start' ? startSelect : endSelect;
    setMaking(null);
    picker.current?.focus();
  };

  // The new place becomes that end: the box its place is reached by, as picking it would.
  const handlePlaceSaved = (saved: HotspotRow) => {
    if (!making) return;
    setMade((previous) => [...previous, saved]);
    const place = placeOfBox(groupPlaces([...hotspots, saved]), saved.id);
    pickEnd(making, place ? boxFor(place, ends[making].at) : saved.id);
    onPlaceSaved?.();
    closeMaking();
  };

  return {
    hotspots,
    places,
    start,
    end,
    isEndReached: ends.isEndReached,
    isFromTail: ends.isFromTail,
    isBackward: ends.isBackward,
    headId: head.boxId,
    tailId: tail.boxId,
    head: head.box,
    tail: tail.box,
    headPlace: head.box && head.place,
    tailPlace: tail.box && tail.place,
    making,
    startSelect,
    endSelect,
    pickChoice,
    closeMaking,
    handlePlaceSaved,
  };
}
