import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import type { StopNotesData, StopNotesViewKind } from './stop-notes-view';
import { makeStopNotesViewAgain } from '../lazy-screens';
import type { RecordingTrail } from '../map/recording-trail';
import { keptNote, markFixIndexes } from '../recorder/recording-marks';
import type { RecordingState } from '../recorder/recording-state';

type StopNotesRecording = Pick<
  RecordingState,
  'phase' | 'current' | 'fixes' | 'noteMark' | 'deleteMark'
>;

export interface StopNotes {
  /**
   * The Add a stop note pill, for the latest flag: a count that grows with each flag, so the pill
   * is drawn afresh (its `key`) and its time starts again; null while no pill shows.
   */
  pill: number | null;
  /** A stop's card or Stops notes, open over the recording screen; null for neither. */
  view: StopNotesViewKind | null;
  /** The ride's flagged stops, where each was, and how to note or delete one. */
  data: StopNotesData;
  /** How many stops have been given a note: each one more says so in a toast. */
  notesAdded: number;
  /** How many times the card or Stops notes could not be fetched: each one more says so. */
  viewFailures: number;
  /** Flag a stop and the Stops notes button: focus comes back to one as the card or page closes. */
  flagButtonRef: RefObject<HTMLButtonElement | null>;
  notesButtonRef: RefObject<HTMLButtonElement | null>;
  /** A stop just flagged: the pill shows for it, its time starting again. */
  showPill: () => void;
  /** The pill's time is up. */
  dropPill: () => void;
  /** The pill tapped: the card opens for its stop. */
  openCard: () => void;
  openScreen: () => void;
  close: () => void;
  /**
   * The card or Stops notes could not be fetched (the page's error boundary around it): it closes,
   * a toast says so, Pause and Finish stay as they are, and opened again it fetches again.
   */
  failView: () => void;
}

/**
 * The stops' notes on the recording screen: the pill after each flag, the card it opens, and
 * Stops notes from its button. They belong to the recording screen, so each is dropped the moment
 * the page leaves it, as ✕'s question is (use-stop-question.ts).
 */
export function useStopNotes(
  recording: StopNotesRecording,
  trail: RecordingTrail,
  areToastsDrawn: boolean,
): StopNotes {
  const { phase, current } = recording;
  const isOnRecordingScreen = phase === 'recording' || phase === 'paused';
  const [pill, setPill] = useState<number | null>(null);
  const [flagsShown, setFlagsShown] = useState(0);
  const [view, setView] = useState<StopNotesViewKind | null>(null);
  const [notesAdded, setNotesAdded] = useState(0);
  const [viewFailures, setViewFailures] = useState(0);
  // Back to none while the toasts are not drawn (signed out), so drawn again they never take an
  // old note or failure for a new one.
  if (!areToastsDrawn && (notesAdded !== 0 || viewFailures !== 0)) {
    setNotesAdded(0);
    setViewFailures(0);
  }
  if (!isOnRecordingScreen && (pill !== null || view !== null)) {
    setPill(null);
    setView(null);
  }
  const flagButtonRef = useRef<HTMLButtonElement>(null);
  const notesButtonRef = useRef<HTMLButtonElement>(null);
  const marks = current?.marks ?? [];
  const countNoteAdded = () => setNotesAdded((added) => added + 1);
  const close = () => {
    const wasScreen = view?.kind === 'screen';
    flushSync(() => setView(null));
    // Stops notes all deleted, its button is gone with them.
    (wasScreen
      ? (notesButtonRef.current ?? flagButtonRef.current)
      : flagButtonRef.current
    )?.focus();
  };
  return {
    pill: isOnRecordingScreen ? pill : null,
    view: isOnRecordingScreen ? view : null,
    data: {
      marks,
      trail: placedTrail(trail, recording.fixes, marks),
      onNoteMark: (time, note) => {
        // Only a note made, on a stop that had none, says so in the toast: a note changed or
        // saved as it was says nothing.
        const hadNote = (marks.find((mark) => mark.time === time)?.note ?? '') !== '';
        if (recording.noteMark(time, note) && !hadNote && keptNote(note) !== '') countNoteAdded();
      },
      onDeleteMark: recording.deleteMark,
    },
    notesAdded,
    viewFailures,
    flagButtonRef,
    notesButtonRef,
    showPill: () => {
      setPill(flagsShown + 1);
      setFlagsShown((shown) => shown + 1);
    },
    dropPill: () => setPill(null),
    // The pill is always the latest flag's: each flag draws it afresh.
    openCard: () => {
      const latest = marks.at(-1);
      if (latest) setView({ kind: 'card', time: latest.time });
      setPill(null);
    },
    openScreen: () => {
      setPill(null);
      setView({ kind: 'screen' });
    },
    close,
    // Told as React commits the failure (ErrorBoundary): no flushSync there. Focus goes to Flag a
    // stop, which stays as the view goes.
    failView: () => {
      makeStopNotesViewAgain();
      setView(null);
      setViewFailures((failures) => failures + 1);
      flagButtonRef.current?.focus();
    },
  };
}

/**
 * The trail with a pin for every flag. Its pins sit on the fixes that count; a ride with none yet
 * (the phone still finding itself, every fix too rough to keep) takes each flag's place from every
 * fix it has, so its stops still have a place and a map.
 */
function placedTrail(
  trail: RecordingTrail,
  fixes: StopNotesRecording['fixes'],
  marks: NonNullable<NonNullable<StopNotesRecording['current']>['marks']>,
): RecordingTrail {
  if (trail.marks.length >= marks.length || fixes.length === 0) return trail;
  return {
    ...trail,
    marks: markFixIndexes(fixes, marks).map((index, at) => ({
      at: fixes[index].at,
      time: marks[at].time,
    })),
  };
}
