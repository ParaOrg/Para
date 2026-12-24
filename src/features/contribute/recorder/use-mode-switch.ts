import { useState, type RefObject } from 'react';

import type { Fix } from '@/features/routes/model/ride-recording';

import { currentMode, type Mode } from './recording-rules';
import type { Phase } from './recording-state';
import { switchedMode } from './recording-transitions';
import { isSakayHintDue } from './sakay-hint';
import { MODE_LABEL } from '../common/mode-label';
import type { Recording } from '../storage/recording-schema';

interface ModeSwitchOptions {
  phase: Phase;
  current: Recording | null;
  /** The recording's accepted fixes, oldest first. */
  kept: readonly Fix[];
  currentRef: RefObject<Recording | null>;
  keep: (recording: Recording) => void;
  announce: (words: string) => void;
}

export interface ModeSwitch {
  /** The mode the recording is on now: walk is Lakad, ride is Sakay. */
  mode: Mode;
  switchMode: () => void;
  /** "Switch to Sakay?" stands: moving as a vehicle does while on Lakad, and not answered yet. */
  isSakayAsked: boolean;
  /** Stay on Lakad: not asked again until a slower minute has passed (sakay-hint.ts). */
  dismissSakayAsk: () => void;
}

/** "Switch to Sakay?" as last asked, and whether it has had its answer. */
interface SakayAsk {
  recordingId: string;
  /** The time of the fix it was asked at, then of the one it was answered at. */
  askedAt: number;
  isAnswered: boolean;
}

/**
 * The recording's mode, its switch, and the question whether to switch. The question only
 * suggests: nothing switches but a tap. Once asked it stays, through a stop at a light, until it
 * is answered, or the mode or the recording changes under it.
 */
export function useModeSwitch({
  phase,
  current,
  kept,
  currentRef,
  keep,
  announce,
}: ModeSwitchOptions): ModeSwitch {
  const [lastAsk, setLastAsk] = useState<SakayAsk | null>(null);
  const mode = currentMode(current?.modes ?? []);
  const isAskable = phase === 'recording' && mode === 'walk';
  const ask = lastAsk !== null && lastAsk.recordingId === current?.id ? lastAsk : null;
  const isAsked = ask !== null && !ask.isAnswered;
  if (isAsked && !isAskable) setLastAsk({ ...ask, isAnswered: true });
  if (current && isAskable && !isAsked) {
    const modeSince = current.modes[current.modes.length - 1]?.time ?? current.startedAt;
    if (isSakayHintDue({ fixes: kept, mode, modeSince, askedAt: ask?.askedAt ?? null })) {
      const askedAt = kept[kept.length - 1]?.time ?? current.startedAt;
      setLastAsk({ recordingId: current.id, askedAt, isAnswered: false });
    }
  }

  function switchMode() {
    const recording = currentRef.current;
    if (!recording) return;
    const switched = switchedMode(recording, Date.now());
    keep(switched.recording);
    announce(`Switched to ${MODE_LABEL[switched.to]}`);
  }

  // Quiet from the answer on, not from the question: a stop at a light may lie between the two.
  function dismissSakayAsk() {
    const answeredAt = kept[kept.length - 1]?.time;
    setLastAsk(
      (asked) => asked && { ...asked, askedAt: answeredAt ?? asked.askedAt, isAnswered: true },
    );
  }

  return {
    mode,
    switchMode,
    isSakayAsked: isAsked && isAskable,
    dismissSakayAsk,
  };
}
