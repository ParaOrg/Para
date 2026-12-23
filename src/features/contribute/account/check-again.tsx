import { useLayoutEffect, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { AGREEMENT_WORDS } from '../consent/withdrawal-words';

interface CheckAgainProps {
  /** Para is being asked already, so a press does nothing. */
  isAsking: boolean;
  onCheckAgain: () => void;
  /** Takes the focus, where the button had it as it goes. */
  onGone: () => void;
}

/** Asks Para again what it has, and sends no choice. */
export function CheckAgain({ isAsking, onCheckAgain, onGone }: CheckAgainProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const goneRef = useRef(onGone);
  useLayoutEffect(() => {
    goneRef.current = onGone;
  });
  // A layout effect's cleanup runs while the button is still on the page, and still has the focus.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    return () => {
      if (wrap?.contains(document.activeElement)) goneRef.current();
    };
  }, []);
  return (
    <div ref={wrapRef}>
      <Button
        variant="secondary"
        size="small"
        label={AGREEMENT_WORDS.checkAgain}
        // Not `disabled`, which would take the focus from the person who pressed it.
        aria-disabled={isAsking || undefined}
        onClick={onCheckAgain}
      />
    </div>
  );
}
