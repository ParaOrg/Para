import { Suspense, useMemo } from 'react';

import { mergeGaps, type Fix } from '@/features/routes/model/ride-recording';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { cn } from '@/shared/utils/cn';

import { AmberNotice } from './amber-notice';
import { ModeSplitBar } from './mode-split-bar';
import { distanceFigure, figureText, rideTimeText } from '../common/format';
import { lazyScreens, makeSmallMapsAgain } from '../lazy-screens';
import type { RecordingTrail } from '../map/recording-trail';
import type { RecordingFigures } from '../recorder/recording-figures';
import { STOPPED_AT_LIMIT } from '../recorder/ride-limit';
import type { Recording } from '../storage/recording-schema';
import { walkRideSplit, type WalkRideSplit } from '../uploads/packing/walk-ride-split';

interface SaveSummaryProps {
  recording: Recording;
  /** The fixes that count, for its Lakad and Sakay time. */
  fixes: readonly Fix[];
  figures: RecordingFigures;
  /** Its trail, or null with none: then there is no map to show. */
  trail: RecordingTrail | null;
  /** The longest a ride may be is what ended it, not the contributor. */
  isEndedByLimit: boolean;
}

/** The ride as it was recorded, at the top of the Save form (3a, 5449:7739, and 2c, 5449:7516). */
export function SaveSummary({
  recording,
  fixes,
  figures,
  trail,
  isEndedByLimit,
}: SaveSummaryProps) {
  // Kept between renders: six hours of fixes take some 10 ms on a laptop, and the form renders
  // with every key typed in a sheet over it.
  const split = useMemo(() => splitOf(recording, fixes), [recording, fixes]);
  return (
    <>
      {isEndedByLimit && (
        <AmberNotice
          place="form"
          icon="info"
          title={STOPPED_AT_LIMIT}
          body="Everything up to here is kept."
        />
      )}
      {trail?.startAt && (
        <ErrorBoundary fallback={null} onCatch={makeSmallMapsAgain}>
          <div
            className={cn(
              'relative shrink-0 overflow-hidden rounded-2xl bg-surface-secondary',
              isEndedByLimit ? 'h-32' : 'h-46.5',
            )}
          >
            <Suspense fallback={null}>
              <lazyScreens.saveMap trail={trail} />
            </Suspense>
          </div>
        </ErrorBoundary>
      )}
      <dl className="grid grid-cols-3 gap-2">
        <SummaryFigure name="Time" value={rideTimeText(figures.elapsedSeconds)} />
        <SummaryFigure name="Distance" value={figureText(distanceFigure(figures.distanceM))} />
        <SummaryFigure name="Stops flagged" value={String(recording.marks?.length ?? 0)} />
      </dl>
      <ModeSplitBar walkSeconds={split.walkSeconds} rideSeconds={split.rideSeconds} />
    </>
  );
}

/** Its Lakad and Sakay time, the pauses alone left out, as in its Time: the two add up to it. */
const splitOf = (recording: Recording, fixes: readonly Fix[]): WalkRideSplit =>
  walkRideSplit(
    fixes,
    mergeGaps(recording.gaps.filter((gap) => gap.reasons.includes('paused'))),
    recording.startedAt,
    recording.stoppedAt ?? recording.startedAt,
    recording.modes,
  );

interface SummaryFigureProps {
  name: string;
  value: string;
}

function SummaryFigure({ name, value }: SummaryFigureProps) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="text-sm/5 text-content-tertiary">{name}</dt>
      <dd className="text-xl/7 font-bold">{value}</dd>
    </div>
  );
}
