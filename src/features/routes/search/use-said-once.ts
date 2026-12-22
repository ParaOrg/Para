import { useState } from 'react';

/** Not said yet; being said, beside these other words of the live region; or said and over. */
type Said = { step: 'unsaid' } | { step: 'saying'; beside: string } | { step: 'over' };

/**
 * Whether the live region says something now, so it is heard once while it stays true. A screen
 * reader reads the whole region each time any of it changes: once the words beside it change (the
 * count, the row the arrows are on), it is left out, until it stops being true and is so again.
 */
export function useSaidOnce(isTrue: boolean, beside: string): boolean {
  const [said, setSaid] = useState<Said>({ step: 'unsaid' });
  if (!isTrue) {
    if (said.step !== 'unsaid') setSaid({ step: 'unsaid' });
    return false;
  }
  if (said.step === 'unsaid') {
    setSaid({ step: 'saying', beside });
    return true;
  }
  if (said.step === 'over') return false;
  if (said.beside === beside) return true;
  setSaid({ step: 'over' });
  return false;
}
