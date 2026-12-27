import { useRef, useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { RouteRow, DirectionRow } from '@/features/routes/model/routes';

import { isIkotLine } from './line-ends';
import { otherWayNotes } from './return-trip-notes';
import { routeRefusal } from './route-refusal';
import type { SaveIntent } from './save-intent';
import { useRouteMode } from './use-route-mode';
import { useRouteSave } from './use-route-save';
import { useSaveEnds, type LineWithEnds } from './use-save-ends';
import { useSaveFacts } from './use-save-facts';
import type { Drawing } from '../drawing/use-drawing';

export interface UseSavePanelOptions {
  draw: LineWithEnds &
    Pick<Drawing, 'line' | 'segments' | 'borrow' | 'metres' | 'cancel' | 'pickedLoop' | 'pickLoop'>;
  /** The direction being edited, when this is an edit rather than a new save. */
  existing: DirectionRow | null;
  /** The parent route, when adding another direction to a route that exists. */
  route: RouteRow | null;
  /**
   * Which way round the route's empty slot runs, when there is one: the direction this line is
   * being drawn *for*, else null. Not inferred from the line — a return trip drawn from the wrong
   * end must not overwrite the direction that is already there.
   */
  slotReversed?: boolean | null;
  /** Every hotspot, for the two end pickers and for generating the name. */
  hotspots: HotspotRow[];
  /**
   * Every saved direction: for what an Extend borrowed from, for noticing that the chosen ends
   * already make a route whose empty slot this fills, and, in Edit route, for refusing ends
   * another route already has.
   */
  directions?: DirectionRow[];
  /** The line was laid out whole (useRouteStarts): its last point is where it ends. */
  isWhole?: boolean;
  /** Hears the direction a save stored as a draft, and its route. */
  onDrafted?: (directionId: string, routeId: string) => void;
  /** Hears the direction published, and its route when this sidebar's save made the draft. */
  onPublished?: (directionId: string, routeId?: string) => void;
  /** Hears of a place made from the pickers, so the map's own list is read again. */
  onPlaceSaved?: () => void;
}

/**
 * The save panel's state and its submit: the ends (useSaveEnds), the route's
 * facts as typed, what the line is (useSaveFacts), what is locked, why it
 * cannot be saved, and the save itself (useRouteSave), which never goes while
 * there is a reason.
 */
export function useSavePanel({
  draw,
  existing,
  route,
  slotReversed = null,
  hotspots: savedHotspots,
  directions = [],
  isWhole = false,
  onDrafted,
  onPublished,
  onPlaceSaved,
}: UseSavePanelOptions) {
  const parent = existing?.route ?? route;
  const isLoop = isIkotLine(parent, draw.pickedLoop, draw.line);
  const ends = useSaveEnds({
    draw,
    savedHotspots,
    existing,
    parent,
    isReversed: existing?.reversed ?? slotReversed ?? false,
    isWhole,
    isLoop,
    directions,
    onPlaceSaved,
  });
  const { hotspots, headId, tailId, head, tail } = ends;

  const [signboard, setSignboard] = useState(parent?.signboard ?? '');
  const routeMode = useRouteMode(parent);
  // Kept as the route has it: the form no longer asks for one.
  const fareNote = parent?.fareNote ?? '';
  const [via, setVia] = useState(parent?.via ?? '');

  // What this line is, as the panel and the save see it.
  const facts = useSaveFacts({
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
    mode: routeMode.lineMode,
    isLoop,
    signboard,
  });
  const lineIs = { hasEnd: ends.isEndReached, isWhole };
  const otherWay = otherWayNotes(directions, existing ? null : route, hotspots, draw.line, lineIs);
  const { busy, error, save } = useRouteSave({
    facts,
    draw,
    hotspots,
    onDrafted,
    onPublished,
  });

  // A return trip leaves its route as it is; Edit route may change it, for both its directions.
  const routeLocked = !existing && !!parent;
  // The toggle is locked by more than the route's facts: Edit route keeps it too.
  const loopLocked = !!existing || routeLocked;

  // Said over the saves before one is pressed (SaveFooter), and asked again by the save itself.
  const refusal = routeRefusal({ isLoop, signboard, isModeMissing: !routeMode.mode, ends, facts });

  // What Try again presses: the save that failed.
  const lastIntent = useRef<SaveIntent>('draft');
  async function submit(intent: SaveIntent) {
    lastIntent.current = intent;
    if (refusal || !routeMode.mode) return;
    await save(
      {
        routeId: parent?.id ?? null,
        directionId: existing?.id ?? null,
        writeRoute: !!existing,
        signboard,
        mode: routeMode.mode,
        fareNote,
        headHotspotId: isLoop ? null : headId,
        tailHotspotId: isLoop ? null : tailId,
        isLoop,
        via,
      },
      intent,
    );
  }

  return {
    parent,
    ends,
    signboard,
    setSignboard,
    ...routeMode,
    via,
    setVia,
    isLoop,
    setIsLoop: draw.pickLoop,
    facts,
    otherWay,
    busy,
    error,
    refusal,
    routeLocked,
    loopLocked,
    submit,
    tryAgain: () => void submit(lastIntent.current),
  };
}
