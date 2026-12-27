import { keptFixes, type Fix } from '@/features/routes/model/ride-recording';

import { isWalkOnlyOf, type RideFacts } from './stored-facts';
import { distanceOf } from '../recorder/recording-figures';
import { trailOf } from '../recorder/recording-rules';
import type { Recording } from '../storage/recording-schema';

/*
 * Apart from what a card shows without the fixes (stored-facts.ts): reading them brings the
 * recorder's rules, which the card after a save opens without.
 */

/** A recording kept on this phone, from its fixes. */
export function rideFactsOf(recording: Recording, fixes: readonly Fix[]): RideFacts {
  return {
    distanceM: recording.distanceM ?? distanceOf(recording, fixes),
    isWalkOnly: isWalkOnlyOf(recording),
    trail: trailOf(keptFixes(fixes), recording.modes, recording.marks),
  };
}
