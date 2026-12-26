import { useEffect, useRef, type RefObject } from 'react';

import { coarsePointer } from '@/features/routes/map/tap';

import type { useSaveEnds } from './use-save-ends';

interface NextStep {
  /** The panel's form: its submit is the last step. */
  formRef: RefObject<HTMLFormElement | null>;
  /** The pickers of the ends still to be settled, in the line's order. */
  openPickers: RefObject<HTMLElement | null>[];
  /** An ikot still without its Ikot name. */
  isNameMissing: boolean;
}

/** The pickers of a route's ends whose place is still to be picked, or only guessed from far off. */
export const openPickersOf = ({
  start,
  end,
  startSelect,
  endSelect,
}: ReturnType<typeof useSaveEnds>): NextStep['openPickers'] => [
  ...(start.isSettled ? [] : [startSelect]),
  ...(end.isSettled ? [] : [endSelect]),
];

/**
 * Done finished the line: the focus moves into the panel beside it, to the next thing to do there.
 * That is an end whose place is still to be picked or only guessed from far off, then an ikot's
 * name, but not under a finger, where it would open the keyboard, and with nothing missing, Save as
 * draft.
 */
export function useNextStepFocus(finishedCount: number, step: NextStep): void {
  const seenCount = useRef(finishedCount);
  const stepRef = useRef(step);

  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    if (finishedCount === seenCount.current) return;
    seenCount.current = finishedCount;
    const { formRef, openPickers, isNameMissing } = stepRef.current;
    const form = formRef.current;
    const next =
      openPickers[0]?.current ??
      (isNameMissing && !coarsePointer()
        ? form?.querySelector<HTMLElement>('[data-testid="save-ikot-name"]')
        : null) ??
      form?.querySelector<HTMLElement>('button[type="submit"]:enabled');
    next?.focus();
  }, [finishedCount]);
}
