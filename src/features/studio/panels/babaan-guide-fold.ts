import { useState } from 'react';
import * as z from 'zod/mini';

/**
 * Whether the babaan guide is folded, kept per browser so an editor who folded it once is not
 * shown it open on every route. Open until folded.
 */
const FOLD_KEY = 'para.studio.babaan-guide.v1';

const foldSchema = z.object({ isFolded: z.boolean() });

/** Where the fold is kept: the browser's localStorage, or a stand-in in a test. Asked for inside
 * the try, as reaching localStorage itself throws where the browser blocks storage. */
type FoldStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

/** The fold as last kept; open when nothing is kept, or what is kept is not a fold. */
export function readFolded(storage: FoldStorage): boolean {
  try {
    const raw = storage().getItem(FOLD_KEY);
    if (raw === null) return false;
    const kept = foldSchema.safeParse(JSON.parse(raw));
    return kept.success && kept.data.isFolded;
  } catch (error) {
    console.warn('The browser would not say whether the babaan guide was folded.', error);
    return false;
  }
}

/** Keeps the fold for the next time the guide shows. */
export function writeFolded(storage: FoldStorage, isFolded: boolean): void {
  try {
    storage().setItem(FOLD_KEY, JSON.stringify({ isFolded }));
  } catch (error) {
    console.warn('The browser would not keep whether the babaan guide was folded.', error);
  }
}

/** The guide's fold, read once as it shows and kept on every change. */
export function useBabaanGuideFold(): [boolean, (isFolded: boolean) => void] {
  const [isFolded, setIsFolded] = useState(() => readFolded(() => localStorage));
  const setFolded = (next: boolean) => {
    setIsFolded(next);
    writeFolded(() => localStorage, next);
  };
  return [isFolded, setFolded];
}
