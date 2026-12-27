import { fn } from 'storybook/test';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { sampleEntryPoints } from './entry-points-story-data';
import { createLitPoint } from './lit-point';
import type { Drawing } from './use-drawing';

/** The stories' sample line, Tala to SM Fairview: four points. */
export const SAMPLE_POINTS: LngLat[] = [
  [121.043326, 14.742006],
  [121.04184, 14.742003],
  [121.0424, 14.741507],
  [121.0435, 14.7415],
];

/** A stretch that follows a street. */
export const routedStretch = (from: LngLat, to: LngLat, name = 'Sinai Street'): Segment => ({
  snap: 'snapped',
  coordinates: [from, to],
  streets: [{ name, metres: 160 }],
});

/** A stretch drawn by hand. */
export const straightStretch = (from: LngLat, to: LngLat): Segment => ({
  snap: 'freehand',
  coordinates: [from, to],
});

/**
 * A drawing in memory for the stories, every part of it: sample data only, nothing routed or
 * saved. Its buttons report through `fn()`, and what is shown is drawn from what is passed, so a
 * story sets the state it shows rather than reaching it. Points placed are placed by edits, so
 * Undo can take them back unless a story says otherwise.
 */
export function sampleDrawing(state: Partial<Drawing> = {}): Drawing {
  const hasPoints = (state.controlPoints ?? []).length > 0;
  return {
    drawing: true,
    focusMap: fn(),
    controlPoints: [],
    segments: [],
    line: [],
    snapping: 0,
    unresolved: false,
    waiting: 0,
    broughtBack: null,
    freehand: false,
    setFreehand: fn(),
    moving: false,
    setMoving: fn(),
    finish: fn(),
    finishedCount: 0,
    target: { routeId: null, directionId: null },
    area: null,
    borrow: null,
    upload: null,
    denyUpload: fn(),
    picking: null,
    startExtend: fn(),
    keep: fn(),
    showPart: fn(),
    joinGate: fn(),
    connect: fn(),
    lineNow: fn(() => []),
    hasJoin: fn(() => false),
    uTurns: [],
    load: fn(),
    metres: 0,
    start: fn(),
    startWithPoints: fn(),
    startArea: fn(),
    loadArea: fn(),
    adoptHotspot: fn(),
    cancel: fn(),
    undo: fn(),
    redo: fn(),
    canUndo: hasPoints,
    canRedo: false,
    isHolding: false,
    addPoint: fn(),
    insertPoint: fn(),
    deletePoint: fn(),
    toggleSegment: fn(() => Promise.resolve()),
    setStretches: fn(() => Promise.resolve()),
    reverse: fn(),
    pickedEnds: { start: null, end: null },
    pickedLoop: null,
    pickLoop: fn(),
    isTurned: false,
    pickEnd: fn(),
    lit: createLitPoint(),
    isByHandShown: true,
    isAddingPoints: false,
    setIsByHandShown: fn(),
    selected: [],
    select: fn(),
    toggleSelect: fn(),
    entryPoints: sampleEntryPoints(),
    hideHandles: fn(),
    deleteSelected: fn(),
    canPutBack: false,
    deletedCount: 0,
    putBack: fn(),
    followOffer: null,
    takeFollowOffer: fn(),
    ...state,
  };
}
