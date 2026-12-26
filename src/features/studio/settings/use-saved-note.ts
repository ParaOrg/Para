import { useEffect, useState } from 'react';

/** How long the line at the foot says a choice was saved. */
const SAVED_FOR_MS = 3000;

/** What Settings' foot says: nothing new, that a choice was kept, or that it can't be. */
export type SavedNote = 'none' | 'saved' | 'not-kept';

/** Settings' word on the last choice: "saved" for a moment, "couldn't" until one is kept. */
export function useSavedNote() {
  const [note, setNote] = useState<SavedNote>('none');
  // Each choice counts its own moment, one made while the last still shows too.
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    if (note !== 'saved') return;
    const timer = setTimeout(() => setNote('none'), SAVED_FOR_MS);
    return () => clearTimeout(timer);
  }, [note, changes]);
  const noteChange = (isKept: boolean) => {
    setNote(isKept ? 'saved' : 'not-kept');
    setChanges((n) => n + 1);
  };
  return { note, noteChange };
}
