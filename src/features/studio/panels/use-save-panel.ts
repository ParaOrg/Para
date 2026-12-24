import { useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import {
  isClosedLine,
  type RouteRow,
  type TransportMode,
  type DirectionRow,
} from '@/features/routes/model/routes';

import { returnTripNotes } from './return-trip-notes';
import { loopSaveRefusal, saveRefusal } from './save-checks';
import type { SaveIntent } from './save-intent';
import { useRouteSave } from './use-route-save';
import { useSaveEnds, type LineWithEnds } from './use-save-ends';
import { useSaveFacts } from './use-save-facts';
import type { Drawing } from '../drawing/use-drawing';

export interface UseSavePanelOptions {
  draw: LineWithEnds & Pick<Drawing, 'line' | 'segments' | 'borrow' | 'metres' | 'cancel'>;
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
  /** The line was laid out whole, from an OSM route: its last point is where it ends. */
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
 * facts as typed, what the line is (useSaveFacts), what is locked, and the
 * save itself (useRouteSave), refused first in words when it cannot go.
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
  const ends = useSaveEnds({
    draw,
    savedHotspots,
    existing,
    parent,
    isReversed: existing?.reversed ?? slotReversed ?? false,
    isWhole,
    directions,
    onPlaceSaved,
  });
  const { hotspots, headId, tailId, head, tail, headPlace, tailPlace } = ends;

  const [signboard, setSignboard] = useState(parent?.signboard ?? '');
  const [mode, setMode] = useState<TransportMode>(parent?.mode ?? 'jeepney');
  // Kept as the route has it: the form no longer asks for one.
  const fareNote = parent?.fareNote ?? '';
  const [via, setVia] = useState(parent?.via ?? '');
  // An ikot is made one or not and stays so (0021): an edit, a return trip or a retried save keeps
  // what the route is. A new line is ticked while it closes, until the editor ticks or unticks it.
  const [pickedLoop, setIsLoop] = useState<boolean | null>(null);
  const isLoop = parent ? parent.isLoop === true : (pickedLoop ?? isClosedLine(draw.line));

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
    mode,
    isLoop,
    signboard,
  });
  // A return trip short of where the other way began or ended notes it, and saves anyway.
  const loop = existing ? [] : returnTripNotes(directions, route?.id ?? null, hotspots, draw.line);
  const { busy, error, setError, save } = useRouteSave({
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

  async function submit(intent: SaveIntent) {
    const refusal = isLoop
      ? loopSaveRefusal({
          signboard,
          gapM: facts.loopGapM,
          placesCount: facts.loopPlacesCount,
          signboardTaken: facts.signboardTaken,
        })
      : saveRefusal({
          headId,
          tailId,
          headPlace,
          tailPlace,
          endsTaken: facts.endsTaken,
          turnedRound: facts.turnedRound,
        });
    if (refusal) {
      setError(refusal);
      return;
    }
    await save(
      {
        routeId: parent?.id ?? null,
        directionId: existing?.id ?? null,
        writeRoute: !!existing,
        signboard,
        mode,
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
    mode,
    setMode,
    via,
    setVia,
    isLoop,
    setIsLoop,
    facts,
    loop,
    busy,
    error,
    routeLocked,
    loopLocked,
    submit,
  };
}
