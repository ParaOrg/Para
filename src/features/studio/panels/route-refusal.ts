import { coarsePointer } from '@/features/routes/map/tap';

import { loopSaveRefusal, saveRefusal, type SaveRefusal } from './save-checks';
import type { useSaveEnds } from './use-save-ends';
import type { useSaveFacts } from './use-save-facts';

interface RouteAsFilledIn {
  isLoop: boolean;
  signboard: string;
  ends: ReturnType<typeof useSaveEnds>;
  facts: ReturnType<typeof useSaveFacts>;
}

/** Why a route can't be saved as it is filled in, an ikot by its own rules; null when it can. */
export function routeRefusal({
  isLoop,
  signboard,
  ends,
  facts,
}: RouteAsFilledIn): SaveRefusal | null {
  if (!isLoop) {
    const { headId, tailId, headPlace, tailPlace } = ends;
    const { endsTaken, turnedRound } = facts;
    return saveRefusal({ headId, tailId, headPlace, tailPlace, endsTaken, turnedRound });
  }
  return loopSaveRefusal({
    signboard,
    gapM: facts.loopGapM,
    placesCount: facts.loopPlacesCount,
    signboardTaken: facts.signboardTaken,
    isFinger: coarsePointer(),
  });
}
