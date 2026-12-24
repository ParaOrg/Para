import { isNativeApp } from '../native-bridge/native-app';
import type { WatchError } from '../native-bridge/native-contract';
import type { PageProblem } from '../notices/page-problem';
import {
  LOCATION_BLOCKED_PROBLEM,
  LOCATION_OFF_PROBLEM,
  POSITION_LOST_PROBLEM,
} from '../notices/recorder-problems';

const PERMISSION_DENIED = 1;

/** What a failed location request means for the contributor: what happened, and what to do. */
export function locationProblem(error: WatchError): PageProblem {
  if (error.code === PERMISSION_DENIED) {
    return isNativeApp() ? LOCATION_OFF_PROBLEM : LOCATION_BLOCKED_PROBLEM;
  }
  return POSITION_LOST_PROBLEM;
}
