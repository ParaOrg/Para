import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { distanceFigure, figureText, rideTimeText } from '../common/format';
import { MODE_LABEL } from '../common/mode-label';
import type { RecordingFigures } from '../recorder/recording-figures';
import type { Mode } from '../recorder/recording-rules';

/** What the recording is doing: running, running with no position coming in, or paused. */
export type RecordingStatus = 'recording' | 'no-location' | 'paused';

/** The status dot's colour: the mode's while recording. */
export function statusDot(mode: Mode, status: RecordingStatus): string {
  if (status === 'paused') return 'bg-content-tertiary';
  if (status === 'no-location') return 'bg-content-warning';
  return mode === 'walk' ? 'bg-blue-700' : 'bg-green-700';
}

interface StatusLineProps {
  mode: Mode;
  status: RecordingStatus;
}

/** Under the mode's word: what the recording is doing. */
function StatusLine({ mode, status }: StatusLineProps) {
  if (status === 'no-location') return <span className="text-content-warning">No Location</span>;
  if (status === 'paused') {
    return (
      <>
        <span className="sr-only">Status</span>
        <span aria-hidden>----</span>
      </>
    );
  }
  return (
    <>
      <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', statusDot(mode, status))} />
      Recording
    </>
  );
}

interface StatProps {
  label: string;
  figure: string;
}

/** Time or Distance: the figure over its name. */
function Stat({ label, figure }: StatProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col-reverse text-center">
      <dt className="text-sm/5 text-content-tertiary">{label}</dt>
      <dd className="text-xl/7 font-bold text-content-primary">{figure}</dd>
    </div>
  );
}

interface RecordingCardProps {
  figures: RecordingFigures;
  mode: Mode;
  status: RecordingStatus;
  /** On the card's top edge: the grabber that folds it away. */
  grabber?: ReactNode;
  /** Under the figures: the mode switch and the buttons. */
  children: ReactNode;
}

/**
 * Figma's Recorder panel (5469:32423): Time, the mode with what the recording is doing, and
 * Distance, over the switch and the buttons. The figures change every second, so nothing here
 * is a live region; a switch of mode is announced once on its own (use-recording.ts).
 */
export function RecordingCard({ figures, mode, status, grabber, children }: RecordingCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-4xl bg-surface px-4 pt-2.5 pb-4 font-sn-pro shadow-large">
      {grabber}
      <dl role="group" aria-label="Recording so far" className="flex items-end">
        <Stat label="Time" figure={rideTimeText(figures.elapsedSeconds)} />
        <div className="flex flex-1 flex-col-reverse gap-0.5 text-center">
          <dt className="flex items-center justify-center gap-1.5 text-sm/5 font-medium whitespace-nowrap text-content-tertiary">
            <StatusLine mode={mode} status={status} />
          </dt>
          <dd className="text-3xl/8 font-bold text-content-primary">
            {status === 'paused' ? 'Paused' : MODE_LABEL[mode]}
          </dd>
        </div>
        <Stat label="Distance" figure={figureText(distanceFigure(figures.distanceM))} />
      </dl>
      {children}
    </div>
  );
}
