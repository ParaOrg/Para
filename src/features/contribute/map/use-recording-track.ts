import { useMemo } from 'react';

import type { Fix } from '@/features/routes/model/ride-recording';

import type { RecordingTrail } from './recording-trail';
import { trailOf } from '../recorder/recording-rules';
import type { MarkRow, ModeRow } from '../storage/recording-schema';

export interface RecordingTrack {
  trail: RecordingTrail;
}

const NO_MODES: readonly ModeRow[] = [];
const NO_MARKS: readonly MarkRow[] = [];

/**
 * What the map is shown of a recording, from the fixes that count: the trail so far, and where it
 * ended once it `hasEnded` (the Save form): until then the rider's own dot is there.
 */
export function useRecordingTrack(
  kept: readonly Fix[],
  recordedModes: readonly ModeRow[] | undefined,
  recordedMarks: readonly MarkRow[] | undefined,
  hasEnded: boolean,
): RecordingTrack {
  const modes = recordedModes ?? NO_MODES;
  const marks = recordedMarks ?? NO_MARKS;
  const whole = useMemo(() => trailOf(kept, modes, marks), [kept, modes, marks]);
  const trail = useMemo(() => (hasEnded ? whole : { ...whole, endAt: null }), [whole, hasEnded]);

  return { trail };
}
