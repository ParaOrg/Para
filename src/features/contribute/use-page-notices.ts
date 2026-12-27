import { useState } from 'react';

import type { AccountGateState } from './account/use-account-gate';
import { useLatch } from './common/use-latch';
import type { MapNote, MapNoteGiven } from './notices/map-note';
import type { PageToastsProps } from './notices/page-toasts';
import type { PointsLostGiven } from './notices/points-lost';
import type { RecordingState } from './recorder/recording-state';

type NoticesRecording = Pick<
  RecordingState,
  'phase' | 'problem' | 'locationProblem' | 'isWakeRefused' | 'lastSaved' | 'markPlace'
>;

interface PageNoticesInput {
  recording: NoticesRecording;
  accountGate: AccountGateState;
  /** A stop just flagged: its note's pill shows. */
  onFlagged: () => void;
  /** How many stops' notes have been saved from their card: each one more says so in a toast. */
  notesAdded: number;
  /** How many times a stop's card or Stops notes could not be fetched: each one more says so. */
  stopNotesFailures: number;
}

export interface PageNotices {
  /** What the page's toasts say now. */
  toasts: PageToastsProps;
  /** Whether a toast has had something to say: their code is fetched then, and kept. */
  hasHadToasts: boolean;
  /** The locator's note, or null when it is taken back. */
  handleMapNote: (note: MapNote | null) => void;
  /** Flag a stop: marks the place, and its note's pill shows. */
  handleFlag: () => void;
}

/**
 * Said in toasts at the top: what went wrong, until closed or fixed (the recorder's problem, a
 * recording running with the screen free to sleep), a stop's note saved, and what of a ride could not be kept.
 * Their code is fetched the first time there is one, then kept, to take them away once fixed.
 */
export function usePageNotices({
  recording,
  accountGate,
  onFlagged,
  notesAdded,
  stopNotesFailures,
}: PageNoticesInput): PageNotices {
  const isScreenFreeToSleep = recording.phase === 'recording' && recording.isWakeRefused;
  // The locator's note: what it says, and a count that grows with each tap, said again each time.
  const [mapNote, setMapNote] = useState<MapNoteGiven | null>(null);
  const handleMapNote = (note: MapNote | null) =>
    setMapNote((given) => (note ? { note, timesGiven: (given?.timesGiven ?? 0) + 1 } : null));
  const handleFlag = () => {
    if (recording.markPlace()) onFlagged();
  };
  // Points of the ride the phone could not keep, told once at its save. Back to none while the
  // toasts are not drawn.
  const [pointsLost, setPointsLost] = useState<PointsLostGiven | null>(null);
  const [toldOfSave, setToldOfSave] = useState(recording.lastSaved);
  if (recording.lastSaved !== toldOfSave) {
    setToldOfSave(recording.lastSaved);
    const failedFixWrites = recording.lastSaved?.failedFixWrites ?? 0;
    if (failedFixWrites > 0) {
      setPointsLost((told) => ({ failedFixWrites, times: (told?.times ?? 0) + 1 }));
    }
  }
  if (accountGate !== 'ready' && pointsLost) setPointsLost(null);
  const hasHadToasts = useLatch(
    recording.problem !== null ||
      isScreenFreeToSleep ||
      mapNote !== null ||
      notesAdded !== 0 ||
      stopNotesFailures !== 0 ||
      pointsLost !== null,
  );
  return {
    toasts: {
      problem: recording.problem,
      isScreenFreeToSleep,
      // The recording screen says it over its card: a toast would say it twice.
      mapNote: recording.locationProblem ? null : mapNote,
      notesAdded,
      stopNotesFailures,
      pointsLost,
    },
    hasHadToasts,
    handleMapNote,
    handleFlag,
  };
}
