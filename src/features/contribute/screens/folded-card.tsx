import type { Ref } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { statusDot, type RecordingStatus } from './recording-card';
import { distanceFigure, figureText, rideTimeText } from '../common/format';
import { MODE_LABEL } from '../common/mode-label';
import type { RecordingFigures } from '../recorder/recording-figures';
import type { Mode } from '../recorder/recording-rules';

const HEADING = {
  paused: () => 'Paused',
  recording: (mode: Mode) => MODE_LABEL[mode],
  'no-location': () => 'No location',
} satisfies Record<RecordingStatus, (mode: Mode) => string>;

interface FoldedCardProps {
  figures: RecordingFigures;
  mode: Mode;
  status: RecordingStatus;
  /** The id of the card it brings back. */
  controls: string;
  onOpen: () => void;
  openButtonRef: Ref<HTMLButtonElement>;
}

/**
 * The recording card folded away (1e, 5448:5892): a pill with the mode and the figures, so the map
 * has the screen. The chevron brings the card back.
 */
export function FoldedCard({
  figures,
  mode,
  status,
  controls,
  onOpen,
  openButtonRef,
}: FoldedCardProps) {
  return (
    <div className="flex h-16 items-center gap-2 rounded-full bg-surface py-2 pr-2.5 pl-5 font-sn-pro shadow-large">
      <span aria-hidden className={cn('size-3 shrink-0 rounded-full', statusDot(mode, status))} />
      <div role="group" aria-label="Recording so far" className="min-w-0 flex-1">
        <p className="truncate text-base-lower/6 font-bold text-content-primary">
          {HEADING[status](mode)}
        </p>
        <p className="truncate text-sm/5 text-content-tertiary">
          {rideTimeText(figures.elapsedSeconds)} · {figureText(distanceFigure(figures.distanceM))}
        </p>
      </div>
      <button
        ref={openButtonRef}
        type="button"
        aria-label="Show the recording card"
        aria-expanded={false}
        aria-controls={controls}
        onClick={onOpen}
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-secondary p-1.5 text-content-primary"
      >
        <span aria-hidden className="size-5 rotate-180 *:size-full">
          <ChevronDownIcon />
        </span>
      </button>
    </div>
  );
}
