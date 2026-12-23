import { useRef, useState } from 'react';

import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import type { LngLat } from '@/shared/utils/geo';

/**
 * Where the commuter is, as CommuterLocation tells it (the first fix, then each 50 m), kept in
 * memory only, for the tip of a loop's trip: where its timeline leaves from, chosen once as the
 * trip opens (useLoopTip). A ref, not state: a fix renders nothing here, and only the trip's
 * opening reads it. Each place is handed on to each `onPlace` too (useNearerWay's and
 * useRoutesNear's locate). `fix` is the one piece held as state: the first fix since location
 * came on, null with it off, so the page renders on those two changes alone (a chip's list near
 * the map's centre sorts again from the commuter, useChipPick).
 */
export function useCommuterWhere(...onPlace: ((at: LngLat | null) => void)[]) {
  const where = useRef<CommuterWhere | null>(null);
  const [whereFix, setWhereFix] = useState<LngLat | null>(null);
  const handleWhere = (at: CommuterWhere | null) => {
    where.current = at;
    setWhereFix((fix) => (at ? (fix ?? at.at) : null));
    for (const tell of onPlace) tell(at?.at ?? null);
  };
  return { where, fix: whereFix, handleWhere };
}
