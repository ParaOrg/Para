import { cn } from '@/shared/utils/cn';

import { isCutAtLimit } from './along-the-way';
import { duration, kilometres, manilaTime, vehicleName } from './contribution-format';
import { RecordingName } from './recording-name';
import { RecordingStatePill } from './recording-state-pill';
import { VehicleIcon } from './vehicle-icon';
import type { Contribution } from '../data/contributions-read';

const factsOf = (c: Contribution): string =>
  [
    vehicleName(c.vehicle),
    kilometres(c.distanceM),
    duration(c.endedAt - c.startedAt),
    isCutAtLimit(c) && 'cut',
    c.hiddenAt !== null && 'hidden',
  ]
    .filter(Boolean)
    .join(' · ');

interface ContributionRowProps {
  contribution: Contribution;
  onOpen: (id: string) => void;
  /** Its row pointed at or focused, for its line on the map; null once it is not. */
  onPoint: (id: string | null) => void;
}

/** One recording in the list (5455:8343): its two ends, its facts, when, and its phone. */
export function ContributionRow({ contribution: c, onOpen, onPoint }: ContributionRowProps) {
  const handlePoint = () => onPoint(c.id);
  const handleLeave = () => onPoint(null);
  return (
    <button
      type="button"
      data-recording={c.id}
      onClick={() => onOpen(c.id)}
      onPointerEnter={handlePoint}
      onPointerLeave={handleLeave}
      onFocus={handlePoint}
      onBlur={handleLeave}
      className={cn(
        'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-bg-surface-secondary',
        'focus-visible:bg-bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-para-border-focus',
      )}
    >
      <span className="size-6 shrink-0 text-text-primary *:size-full">
        <VehicleIcon vehicle={c.vehicle} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 text-sm/5 font-semibold wrap-break-word text-text-primary">
            <RecordingName contribution={c} />
          </span>
          <RecordingStatePill contribution={c} />
        </span>
        <span className="text-sm/5 text-text-secondary">{factsOf(c)}</span>
        <span className="text-xs/4 text-text-tertiary">
          {manilaTime(c.startedAt)}
          {c.phoneCode !== null && ` · Phone ${c.phoneCode}`}
        </span>
      </span>
    </button>
  );
}
