import { useState } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';
import type { HotspotKind, HotspotRow } from '@/features/routes/model/hotspots';

import { takesBound } from '../data/takes-bound';

/**
 * The bound the form has for a box, as its save will keep it; what to give the save, nothing where
 * the box takes no bound, which leaves what is saved as it is; and the control's part, null there.
 */
export function useBoxBound(
  kind: HotspotKind,
  station: string | null,
  existing: HotspotRow | null,
) {
  const saved = existing?.bound ?? null;
  const [chosen, setChosen] = useState<Bound | null>(saved);
  if (!takesBound(kind, station, existing))
    return { bound: saved, toSave: undefined, choice: null };
  return { bound: chosen, toSave: chosen, choice: { bound: chosen, onChange: setChosen } };
}
