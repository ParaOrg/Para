import { useRef, useState } from 'react';

import { isVague, type CommuterWhere } from '@/features/routes/model/loop-tip';
import type { LngLat } from '@/shared/utils/geo';

/** The first fix since location came on, and what has come of it. */
export interface WhereFix extends CommuterWhere {
  /** Where the commuter turned out to be as a vague fix sharpened, the last time one did. */
  sharpenedAt: LngLat | null;
}

/**
 * Where the commuter is, as CommuterLocation tells it (the first fix, then each 50 m), kept in
 * memory only, for the tip of a loop's trip: where its timeline leaves from, chosen once as the
 * trip opens (useLoopTip). A ref, not state: a fix renders nothing here, and only the trip's
 * opening reads it. Each place is handed on to each `onPlace` too (useNearerWay's and
 * useRoutesNear's locate). `fix` is the one piece held as state: the first fix since location
 * came on, null with it off, and where a vague one sharpened, so the page renders on those changes
 * alone (a chip's list near the map's centre sorts again from the commuter, useChipPick; Go here
 * plans again from the sharper place, useGoHereStart).
 */
export function useCommuterWhere(...onPlace: ((at: LngLat | null) => void)[]) {
  const where = useRef<CommuterWhere | null>(null);
  const [whereFix, setWhereFix] = useState<WhereFix | null>(null);
  const handleWhere = (at: CommuterWhere | null) => {
    const wasVague = where.current !== null && isVague(where.current);
    where.current = at;
    if (!at) setWhereFix(null);
    else if (wasVague && !isVague(at))
      setWhereFix((fix) => ({ ...(fix ?? at), sharpenedAt: at.at }));
    else setWhereFix((fix) => fix ?? { ...at, sharpenedAt: null });
    for (const tell of onPlace) tell(at?.at ?? null);
  };
  return { where, fix: whereFix, handleWhere };
}
