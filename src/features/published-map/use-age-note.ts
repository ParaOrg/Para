import { useEffect, useState } from 'react';

/** The note about the map's age: not there, up, or on its way out. */
export type AgeNote = 'none' | 'shown' | 'fading';

/** How long "Not refreshed" stays, and its fade after that (`duration-gentle`, tokens.css). */
export const STALE_NOTE_MS = 5000;
const FADE_MS = 300;

/**
 * Whether the note about the map's age is up (Notices). "Offline" stays for as long as it is so.
 * "Not refreshed" is said once and then goes: the map in use is whole, only maybe not the newest.
 */
export function useAgeNote(offline: boolean, isStale: boolean): AgeNote {
  const [staleNote, setStaleNote] = useState<AgeNote>('shown');
  const isStaleOnline = isStale && !offline;

  useEffect(() => {
    if (!isStaleOnline) return;
    const fade = setTimeout(() => setStaleNote('fading'), STALE_NOTE_MS);
    const leave = setTimeout(() => setStaleNote('none'), STALE_NOTE_MS + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(leave);
      setStaleNote('shown'); // For the next time the map goes stale.
    };
  }, [isStaleOnline]);

  if (offline) return 'shown';
  return isStale ? staleNote : 'none';
}
