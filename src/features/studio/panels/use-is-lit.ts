import { useSyncExternalStore } from 'react';

import type { LitPoint } from '../drawing/lit-point';

/** Whether a row's point is the one lit (lit-point.ts): only the rows it changes for draw again. */
export function useIsLit(lit: LitPoint, index: number | null): boolean {
  return useSyncExternalStore(lit.subscribe, () => index !== null && lit.get() === index);
}
