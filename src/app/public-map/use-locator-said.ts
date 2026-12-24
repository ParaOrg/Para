import { useState } from 'react';

import type { LocatorNote } from '@/features/locator';

import type { SaidNote } from './page-toasts';

/** What the locator has to say, and how many times it has said it (Locator's onNote). */
export function useLocatorSaid() {
  const [locatorNote, setLocatorNote] = useState<SaidNote | null>(null);
  const handleLocatorNote = (note: LocatorNote | null) => {
    setLocatorNote((last) => note && { note, saying: (last?.saying ?? 0) + 1 });
  };
  return { locatorNote, handleLocatorNote };
}
