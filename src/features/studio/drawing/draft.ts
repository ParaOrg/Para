import { useEffect, type RefObject } from 'react';
import * as z from 'zod/mini';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { clearDraftAbout, keepDraftAbout, type DraftAbout } from './draft-about';
import { waitingRuns } from './drawing-edits';
import type { AreaTarget, Borrow, DrawnUpload, Target } from './drawing-types';
import type { StationEntryPoints } from './station-entry-points';
import {
  fromStored,
  storedDraftSchema,
  toStored,
  type Draft,
  type DraftSegment,
} from './stored-draft';

/**
 * An in-progress drawing lives here until it is saved or discarded. Signing in
 * via magic link reloads the page, and a refresh is one keystroke away; either
 * would otherwise throw away twenty minutes of clicking.
 *
 * The key and the shape (stored-draft.ts) are a contract: six suites and check-build read them.
 */
const DRAFT_KEY = 'para.draft.v1';

/**
 * The draft on this device, or null: none, unreadable, not the shape above
 * (an older build's, a hand edit, a half-written save), or with no points.
 * One that is not read is discarded: useDraftSaving clears it on the page's first render.
 */
export function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = z.safeParse(storedDraftSchema, JSON.parse(raw));
    return d.success && d.data.controlPoints.length > 0 ? fromStored(d.data) : null;
  } catch {
    return null;
  }
}

/**
 * What the restore effect sets, from a draft: each piece of the drawing with
 * its absent ones defaulted, the pending stand-ins stripped to plain segments,
 * the join point by index (the very object in `controlPoints`, which the hook
 * holds by identity), and the runs of pending gaps to ask the router for
 * again, none for an area (a hotspot's edges are never routed). Pure: the
 * effect in useDrawing reads the draft and asks.
 */
export function restoredState(d: Draft): {
  area: AreaTarget | null;
  controlPoints: LngLat[];
  segments: Segment[];
  target: Target;
  borrow: Borrow | null;
  join: LngLat | null;
  upload: DrawnUpload | null;
  station: StationEntryPoints | null;
  pendingRuns: [number, number][];
} {
  const area = d.area ?? null;
  const saved = d.segments ?? [];
  return {
    area,
    controlPoints: d.controlPoints,
    segments: saved.map((s) =>
      s?.pending
        ? {
            snap: s.snap,
            coordinates: s.coordinates,
            ...(s.handles ? { handles: s.handles } : {}),
          }
        : s,
    ),
    target: d.target ?? { routeId: null, directionId: null },
    borrow: d.borrow ?? null,
    join: typeof d.join === 'number' ? (d.controlPoints[d.join] ?? null) : null,
    upload: d.upload ?? null,
    station: d.station ?? null,
    pendingRuns: area ? [] : waitingRuns(saved, (s) => !!s.pending),
  };
}

/** Lets go of the draft as a drawing ends, not an effect later: a closed tab could beat that. */
export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
    clearDraftAbout();
  } catch {
    /* storage unavailable: nothing was kept */
  }
}

/**
 * Keeps the draft in step with the drawing: written while there are points, gone when there are
 * none or it ends. A segment still waiting for the router is written `pending`, so a reload asks again.
 */
export function useDraftSaving(
  state: {
    drawing: boolean;
    controlPoints: LngLat[];
    segments: Segment[];
    target: Target;
    area: AreaTarget | null;
    borrow: Borrow | null;
    upload: DrawnUpload | null;
    station: StationEntryPoints | null;
    tool: DraftAbout['tool'];
    /** When a drawing brought back was last changed, while it is as it was then. */
    savedAt: number | null;
  },
  joinRef: RefObject<LngLat | null>,
  isStandIn: (s: Segment) => boolean,
): void {
  const { drawing, controlPoints, segments, target, area, borrow, upload, station, tool, savedAt } =
    state;
  useEffect(() => {
    // Not drawing, or every point undone: nothing to keep, nor for a reload to bring back.
    if (!drawing || controlPoints.length === 0) {
      clearDraft();
      return;
    }
    const marked = segments.map((s): DraftSegment =>
      s && isStandIn(s) ? { ...s, pending: true } : s,
    );
    const joinAt = joinRef.current ? controlPoints.indexOf(joinRef.current) : -1;
    const join = joinAt === -1 ? null : joinAt;
    try {
      const kept = { controlPoints, segments: marked, target, area, borrow, join, upload, station };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(toStored(kept)));
      keepDraftAbout({ savedAt: savedAt ?? Date.now(), tool });
    } catch {
      /* storage unavailable: drafts simply do not persist */
    }
  }, [
    drawing,
    controlPoints,
    segments,
    target,
    area,
    borrow,
    upload,
    station,
    tool,
    savedAt,
    joinRef,
    isStandIn,
  ]);
}
