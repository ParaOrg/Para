import type { CommuteStatsState } from './commute-stats';
import { AccountError } from '../api/account-problem';
import type { MyStats } from '../api/fetch-my-stats';

const STATS_OFFLINE = 'Your statistics show when you’re online.';

/**
 * What the Commute Statistics show: the last numbers while they are asked again or when asking
 * fails, placeholders until the first come, a line when none could be had, and nothing at all
 * while the project has no stats to give (get_my_stats not there yet).
 */
export function statsState(
  data: MyStats | undefined,
  error: Error | null,
  hasGivenUp: boolean,
  onRetry: () => void,
): CommuteStatsState | null {
  if (data) {
    return {
      kind: 'shown',
      numbers: {
        recordings: data.rides,
        seconds: data.movingSeconds + data.standingSeconds,
        distanceM: data.distanceM,
        walkM: data.walkM,
        farePhpTotal: data.farePhpTotal,
        fareRecordings: data.fareRecordings,
        ridesByVehicle: {
          jeep: data.ridesByVehicle.jeep,
          eJeep: data.ridesByVehicle.eJeep,
          uvExpress: data.ridesByVehicle.uvExpress,
          bus: data.ridesByVehicle.bus,
          train: data.ridesByVehicle.train,
          ferry: data.ridesByVehicle.ferry,
        },
      },
    };
  }
  if (hasGivenUp) return { kind: 'failed', message: STATS_OFFLINE, onRetry };
  if (!error) return { kind: 'loading' };
  if (error instanceof AccountError && error.problem === 'unavailable') return null;
  return {
    kind: 'failed',
    message:
      error instanceof AccountError && error.problem === 'offline'
        ? STATS_OFFLINE
        : 'Your statistics can’t be shown right now.',
    onRetry,
  };
}
