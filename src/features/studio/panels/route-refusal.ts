import { coarsePointer } from '@/features/routes/map/tap';

import { loopSaveRefusal, NO_VEHICLE, saveRefusal, type SaveRefusal } from './save-checks';
import type { useSaveEnds } from './use-save-ends';
import type { useSaveFacts } from './use-save-facts';

interface RouteAsFilledIn {
  isLoop: boolean;
  signboard: string;
  isModeMissing: boolean;
  ends: ReturnType<typeof useSaveEnds>;
  facts: ReturnType<typeof useSaveFacts>;
}

/** Why a route can't be saved as it is filled in, an ikot by its own rules; null when it can. */
export function routeRefusal({
  isLoop,
  signboard,
  isModeMissing,
  ends,
  facts,
}: RouteAsFilledIn): SaveRefusal | null {
  const noVehicle = isModeMissing ? NO_VEHICLE : null;
  if (!isLoop) {
    const { headId, tailId, headPlace, tailPlace } = ends;
    const { endsTaken, turnedRound } = facts;
    return (
      saveRefusal({ headId, tailId, headPlace, tailPlace, endsTaken, turnedRound }) ?? noVehicle
    );
  }
  return (
    loopSaveRefusal({
      signboard,
      gapM: facts.loopGapM,
      placesCount: facts.loopPlacesCount,
      signboardTaken: facts.signboardTaken,
      isFinger: coarsePointer(),
    }) ?? noVehicle
  );
}
