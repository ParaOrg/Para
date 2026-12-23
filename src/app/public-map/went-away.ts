import { isVague, NEAR_MAX_ACCURACY_M, type CommuterWhere } from '@/features/routes/model/loop-tip';
import { haversine } from '@/shared/utils/geo';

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
 * same not gone yet as nearly back (useGoHereEnds). Away is more than NEAR_MAX_ACCURACY_M over what
 * the two fixes may each be out by, as a phone lying still indoors can give two that far apart; and
 * by a sure fix alone.
 */
export function createWentAway(): WentAway {
  let from: CommuterWhere | null = null;
  let hasLeft = false;
  return {
    told: (at) => {
      if (isVague(at)) return;
      from ??= at;
      const outM = from.accuracyM + at.accuracyM;
      hasLeft ||= haversine(from.at, at.at) > NEAR_MAX_ACCURACY_M + outM;
    },
    mark: (at) => {
      from = at && !isVague(at) ? at : null;
      hasLeft = false;
    },
    hasLeft: () => hasLeft,
  };
}
