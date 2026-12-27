import { useState, type KeyboardEvent } from 'react';

import { exactKilometres, exactKm } from './contribution-format';
import type { TakenPart } from './use-taken-part';
import { metresAfterKey, MIN_PART_M, withEnd, type PartEnd } from '../strip/part-range';

/** Digits, and a point or a comma before the rest. */
const NUMBER = /^\d+([.,]\d*)?$/;

const metresTyped = (text: string): number | null =>
  NUMBER.test(text.trim()) ? Number(text.trim().replace(',', '.')) * 1000 : null;

interface Typed {
  end: PartEnd;
  text: string;
  /** Where the end stood as it was typed. */
  atM: number;
  isWrong: boolean;
}

/**
 * A part's two ends as they are typed, in kilometres along the ride. What is typed counts once the
 * field is left, or at Enter; the up and down arrows move the end as they do on its handle.
 */
export function usePartFields({ part, totalM, move, isLocked }: TakenPart) {
  const [kept, setKept] = useState<Typed | null>(null);
  const [moved, setMoved] = useState('');
  const metresOf = (end: PartEnd) => (end === 'from' ? part.fromM : part.toM);
  // Its handle moved the end meanwhile: what was typed for it is no longer asked for.
  const typed = kept && metresOf(kept.end) === kept.atM ? kept : null;

  /** Counts what was typed; false when it is no distance, which is then said. */
  const settle = (): boolean => {
    if (!typed) return true;
    const { end, text } = typed;
    const asked = metresTyped(text);
    if (asked === null) {
      setKept({ ...typed, isWrong: true });
      return false;
    }
    const after = withEnd(part, end, asked, totalM);
    const at = end === 'from' ? after.fromM : after.toM;
    setMoved(
      exactKm(at) === exactKm(asked)
        ? ''
        : `Moved to ${exactKilometres(at)}: the ride is ${exactKilometres(totalM)}, and a part at least ${exactKilometres(MIN_PART_M)}.`,
    );
    move(end, asked);
    setKept(null);
    return true;
  };

  return {
    textOf: (end: PartEnd) => (typed?.end === end ? typed.text : exactKm(metresOf(end))),
    /** The end whose text is no distance, once it was left; null when both are one. */
    wrongEnd: typed?.isWrong ? typed.end : null,
    isLocked,
    /** Said when what was typed was brought within the ride. */
    moved,
    /** Whether something typed is not counted yet. */
    isTyping: typed !== null,
    settle,
    handleChange: (end: PartEnd, text: string) => {
      setKept({ end, text, atM: metresOf(end), isWrong: false });
      setMoved('');
    },
    handleKeyDown: (end: PartEnd, event: KeyboardEvent) => {
      if (event.key === 'Enter') settle();
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const metres = metresAfterKey(event.key, metresOf(end), totalM);
      setKept(null);
      setMoved('');
      if (metres !== null) move(end, metres);
    },
  };
}

export type PartFieldsState = ReturnType<typeof usePartFields>;
