import { useEffect, useRef, type RefObject } from 'react';

interface NextStep {
  /** The panel's form: its submit is the last step. */
  formRef: RefObject<HTMLFormElement | null>;
  /** The pickers of the ends still to be settled, in the line's order. */
  openPickers: RefObject<HTMLSelectElement | null>[];
  /** An ikot still without its Ikot name. */
  isNameMissing: boolean;
}

/**
 * Done finished the line: the focus moves into the panel beside it, to the next thing to do there.
 * That is an end whose place is still to be picked or only guessed from far off, then an ikot's
 * name, and with nothing missing, Save as draft.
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
      (isNameMissing ? form?.querySelector<HTMLElement>('[data-testid="save-ikot-name"]') : null) ??
      form?.querySelector<HTMLElement>('button[type="submit"]:enabled');
    next?.focus();
  }, [finishedCount]);
}
