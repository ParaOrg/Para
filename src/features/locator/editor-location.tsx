import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type ReactNode } from 'react';

import type { Turn } from '@/shared/hooks/commit-turn';
import type { Snap } from '@/shared/ui/sheet-gesture';
import { isCoarsePointer } from '@/shared/utils/coarse-pointer';

import { gazeSubjects, type Picks } from './dot-gaze';
import { LocatorAloud } from './locator-aloud';
import type { LocatorMode } from './locator-button';
import { noteFor, type LocatorNote } from './locator-note';
import { LocatorOnMap } from './locator-on-map';
import type { LocatorStatus } from './locator-rules';
import { useLocator } from './use-locator';
import { useLocatorMood } from './use-locator-mood';

/** What the page's own button shows, and what its press does. */
export interface EditorLocator {
  mode: LocatorMode;
  status: LocatorStatus;
  /** A press can turn the map the way the editor faces (Locator's `compass`). */
  hasCompass: boolean;
  /** The way they face, degrees from north, while the map stays north up; else null. */
  heading: number | null;
  tap: () => void;
}

interface EditorLocationProps {
  map: MapLibreMap | null;
  /** The open card's height: the camera keeps the editor clear of it as it moves. */
  snap: Snap;
  /** Where they should sit from the map's centre, clear of the card on show. */
  offset: () => [number, number];
  cameraTurn: Turn; // The page's turn for the camera (commit-turn.ts): after the cards'.
  picks: Picks; // What was just picked, for the dot's gaze.
  hushedAt: { readonly current: number };
  /** What the locator has to say, at each refused press; null once a fix comes. */
  onNote: (note: LocatorNote | null) => void;
  /** The page's button. */
  children: (locator: EditorLocator) => ReactNode;
}

/**
 * The studio's locator: the commuter's, its camera and its dot on the map, with the button drawn
 * by the page, among its own map tools. A child of the page for the same reason as
 * CommuterLocation: each fix and each turn of the phone renders this alone.
 */
export function EditorLocation({
  map,
  snap,
  offset,
  cameraTurn,
  picks,
  hushedAt,
  onNote,
  children,
}: EditorLocationProps) {
  const locator = useLocator(map, { compass: isCoarsePointer, snap, offset, cameraTurn });
  const { mode, status, noFix, isHushed, isTurnRefused, taps, heading } = locator;
  const { mood, face, beat, poke } = useLocatorMood(locator);

  // The page's message is outside React's reach from here: it is told, not rendered. Each press
  // still refused says it again.
  const latestOnNote = useRef(onNote);
  useEffect(() => {
    latestOnNote.current = onNote;
  });
  useEffect(() => {
    const note = noteFor({ status, noFix, isHushed, isTurnRefused });
    if (note !== undefined) latestOnNote.current(note);
  }, [status, noFix, isHushed, isTurnRefused, taps]);

  return (
    <>
      <LocatorAloud mode={mode} />
      {children({
        mode,
        status,
        hasCompass: locator.compass,
        heading: mode === 'TrackedLocation' ? heading : null,
        tap: locator.tap,
      })}
      {map && locator.fix && (
        <LocatorOnMap
          map={map}
          fix={locator.fix}
          heading={heading}
          mood={mood}
          face={face}
          beat={beat}
          gazeAt={gazeSubjects(picks, locator.fix.at)}
          hushedAt={hushedAt}
          onPoke={poke}
        />
      )}
    </>
  );
}
