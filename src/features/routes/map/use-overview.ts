import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';
import type { LngLat } from '@/shared/utils/geo';

import { lookAtTrip } from './camera-subject';
import { APP_MOVE } from './map-view';
import { isSheetMove } from './sheet-move';
import { overview } from './use-overviews';
import type { Framed } from '../cards/card-stack';

/** What the Overview button's own fit carries on its events, so it can tell its fit from any other move. */
const OVERVIEW_MOVE = { ...APP_MOVE, overview: true } as const;

const isOverviewMove = (e: object): boolean => 'overview' in e && e.overview === true;

/** The lines a framing takes in, those long enough to fit; none for a place or for nothing. */
const linesOf = (framed: Framed): readonly (readonly LngLat[])[] =>
  framed && 'lines' in framed ? framed.lines.filter((line) => line.length >= 2) : [];

interface Framing {
  framing: string | null;
  lines: readonly (readonly LngLat[])[];
  dock: () => HTMLElement | null;
  snap: Snap;
}

/** The camera takes in what is framed, as the button's own fit, so it reads as at the overview. */
function fitFramed(map: MapLibreMap, at: Framing, fitting: RefObject<string | null>): void {
  if (at.framing === null || at.lines.length === 0) return;
  fitting.current = at.framing;
  overview(map, at.lines, at.dock(), at.snap, OVERVIEW_MOVE);
}

interface Overview {
  /** Whether the Overview button shows: there are routes to take in, and the camera is not on them. */
  isShown: boolean;
  /** The Overview button pressed: the camera takes in what is framed, clear of the sheet. */
  go: () => void;
}

/**
 * The Overview button's camera. The camera is "at the overview" only once the button's own fit
 * has settled on what is framed now, and leaves it with any other move, the commuter's hand (an
 * `originalEvent`) or the app's (a hintuan's glide, locate-me), rather than by comparing bounds.
 * A sheet's move is not one: the framing goes with it.
 * `framing` names what is framed (a trip, the picked cards), null when nothing is; a new name
 * starts away from its overview. It shows only where a press would move the camera: a map, and
 * routes to take in. Nothing else frames them: a trip opening, SWITCH and the filter leave the
 * camera where the commuter has it, so the button is how they ask (the owner, 2026-11-23).
 */
export function useOverview(
  map: MapLibreMap | null,
  framing: string | null,
  framed: Framed,
  dock: () => HTMLElement | null,
  snap: Snap,
): Overview {
  const [settledOn, setSettledOn] = useState<string | null>(null);
  // The framing the button's fit is on its way to; null once any other move starts.
  const fitting = useRef<string | null>(null);
  const lines = linesOf(framed);
  const now = useRef<Framing>({ framing, lines, dock, snap });
  // Kept current as each render commits, for a press to read.
  useLayoutEffect(() => {
    now.current = { framing, lines, dock, snap };
  });

  // Another framing, or none: a sheet moved no longer keeps the last one whole. Before any fit this
  // commit makes (useEffect), after the sheet's own word that it closed (sheet-follow.ts).
  useLayoutEffect(() => {
    if (map) lookAtTrip(map, null);
  }, [map, framing]);

  useEffect(() => {
    if (!map) return;
    const handleMoveStart = (e: object) => {
      // A sheet's move keeps what was taken in whole as it is, above the sheet (sheet-follow.ts).
      if (isOverviewMove(e) || isSheetMove(e)) return;
      fitting.current = null;
      setSettledOn(null);
    };
    // A fit stopped with no move after it (the window losing focus mid-glide) ends with its own
    // data too, and reads as settled: the camera part-way, the button hidden until the next move.
    const handleMoveEnd = (e: object) => {
      if (!isOverviewMove(e) || fitting.current === null) return;
      setSettledOn(fitting.current);
      fitting.current = null;
    };
    map.on('movestart', handleMoveStart);
    map.on('moveend', handleMoveEnd);
    return () => {
      map.off('movestart', handleMoveStart);
      map.off('moveend', handleMoveEnd);
    };
  }, [map]);

  const go = () => {
    if (map) fitFramed(map, now.current, fitting);
  };

  return {
    isShown: !!map && framing !== null && lines.length > 0 && settledOn !== framing,
    go,
  };
}
