import { isVague, NEAR_MAX_ACCURACY_M, type CommuterWhere } from '@/features/routes/model/loop-tip';
import { haversine, type LngLat } from '@/shared/utils/geo';

/** Whether the commuter has been away from a place since it was marked, back there by now or not. */
export interface WentAway {
  /** Each place told of them (useCommuterWhere). */
  told: (at: CommuterWhere) => void;
  /** From here on, away from this place; with none, or a vague one, from the first sure one told. */
  mark: (at: CommuterWhere | null) => void;
  hasLeft: () => boolean;
}

/**
 * Remembers one point and one answer, in memory: a trip planned back to where it started looks the
 * same not gone yet as nearly back (useGoHereEnds). Away is more than NEAR_MAX_ACCURACY_M, by a sure
 * fix alone, as a vague one may be that far out where they stand.
 */
export function createWentAway(): WentAway {
  let from: LngLat | null = null;
  let hasLeft = false;
  return {
    told: (at) => {
      if (isVague(at)) return;
      from ??= at.at;
      hasLeft ||= haversine(from, at.at) > NEAR_MAX_ACCURACY_M;
    },
    mark: (at) => {
      from = at && !isVague(at) ? at.at : null;
      hasLeft = false;
    },
    hasLeft: () => hasLeft,
  };
}
