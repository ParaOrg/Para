import { cn } from '@/shared/utils/cn';

import { duration, kilometres } from './contribution-format';
import { WalkIcon } from './recording-icons';
import { VehicleIcon } from './vehicle-icon';
import type { ContributionMode } from '../data/contribution-events';
import type { Contribution } from '../data/contributions-read';

interface RecordingNumbersProps {
  contribution: Contribution;
  /** How many stops were flagged; null until the trail is read, or when it could not be. */
  flagged: number | null;
  /** How long was walked and ridden, in milliseconds; null as above. */
  times: Record<ContributionMode, number> | null;
}

/** A recording's three numbers over its Lakad and Sakay bar (5455:8547). */
export function RecordingNumbers({ contribution: c, flagged, times }: RecordingNumbersProps) {
  const numbers = [
    { label: 'Time', value: duration(c.endedAt - c.startedAt) },
    { label: 'Distance', value: kilometres(c.distanceM) },
    ...(flagged === null
      ? []
      : [{ label: flagged === 1 ? 'Stop flagged' : 'Stops flagged', value: String(flagged) }]),
  ];
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-2">
        {numbers.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm/5 text-text-tertiary">{label}</dt>
            <dd className="text-xl/7 font-bold text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>
      {times && <ModeBar times={times} vehicle={c.vehicle} />}
    </div>
  );
}

const MODES = [
  { mode: 'walk', label: 'Lakad', bar: 'bg-map-trail-lakad', words: 'text-map-trail-lakad' },
  { mode: 'ride', label: 'Sakay', bar: 'bg-map-trail-sakay', words: 'text-map-trail-sakay' },
] as const;

interface ModeBarProps {
  times: Record<ContributionMode, number>;
  vehicle: string | null;
}

function ModeBar({ times, vehicle }: ModeBarProps) {
  const used = MODES.filter(({ mode }) => times[mode] > 0);
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-3 gap-0.75 overflow-hidden rounded-full">
        {used.map(({ mode, bar }) => (
          <span key={mode} className={bar} style={{ flexGrow: times[mode], flexBasis: 0 }} />
        ))}
      </div>
      <ul className="flex justify-between gap-2">
        {used.map(({ mode, label, words }) => (
          <li key={mode} className="flex items-center gap-1.5 text-sm/5 font-medium">
            <span className={cn('size-4 *:size-full', words)}>
              {mode === 'walk' ? <WalkIcon /> : <VehicleIcon vehicle={vehicle} />}
            </span>
            <span className="text-text-primary">
              {label} {duration(times[mode])}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
