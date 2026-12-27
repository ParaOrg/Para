import { useState } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';
import type { HotspotKind, HotspotRow } from '@/features/routes/model/hotspots';

import { boundToSave, takesBound } from '../data/takes-bound';

/**
 * The bound the form has for a box; what to give the save, nothing where the editor left it as it
 * opened or the box takes none, which leaves what is saved as it is (boundToSave); `onStored`, for
 * the save to call once it is stored; and the control's part, null where the box takes none.
 */
export function useBoxBound(
  kind: HotspotKind,
  station: string | null,
  existing: HotspotRow | null,
) {
  const [opened] = useState<Bound | null>(existing?.bound ?? null);
  const [chosen, setChosen] = useState(opened);
  // A publish refused after its draft was stored leaves the form open on a draft that says it.
  const [isSaid, setIsSaid] = useState(false);
  const isTaken = takesBound(kind, station, existing);
  const toSave = isTaken ? boundToSave(opened, chosen, isSaid) : undefined;
  return {
    bound: isTaken ? chosen : opened,
    toSave,
    onStored: () => {
      if (toSave !== undefined) setIsSaid(true);
    },
    choice: isTaken ? { bound: chosen, onChange: setChosen } : null,
  };
}
