import { useRef } from 'react';

import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import type { LngLat } from '@/shared/utils/geo';

/**
 * Where the commuter is, as CommuterLocation tells it (the first fix, then each 50 m), kept in
 * memory only, for the tip of a loop's trip: where its timeline leaves from, chosen once as the
 * trip opens (useLoopTip). A ref, not state: a fix renders nothing here, and only the trip's
 * opening reads it. Each place is handed on to each of `onPlace` too (useFacingRoutes'
 * handleWhere, and useSavedRoutes' locate, for the way round a route list goes).
 */
export function useCommuterWhere(...onPlace: ((at: LngLat | null) => void)[]) {
  const where = useRef<CommuterWhere | null>(null);
  const handleWhere = (at: CommuterWhere | null) => {
    where.current = at;
    for (const tell of onPlace) tell(at?.at ?? null);
  };
  return { where, handleWhere };
}
