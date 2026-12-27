import type { Mode } from '@/features/routes/model/ride-recording';
import { cn } from '@/shared/utils/cn';

import { rideTimeText } from '../common/format';
import { RecordingIcon } from '../common/recording-icon';

const MODES = {
  walk: { name: 'Lakad', icon: 'walk', bar: 'bg-blue-700', tint: 'text-blue-700' },
  ride: { name: 'Sakay', icon: 'jeep', bar: 'bg-green-700', tint: 'text-green-700' },
} as const satisfies Record<Mode, unknown>;

interface ModeSplitBarProps {
  walkSeconds: number;
  rideSeconds: number;
}

/**
 * How much of the ride was Lakad and how much Sakay (3a, 5449:7739): a bar in the trail's two
 * colours, and each one's name and time under it. A mode the ride never had is left out.
 */
export function ModeSplitBar({ walkSeconds, rideSeconds }: ModeSplitBarProps) {
  const parts = [
    { ...MODES.walk, seconds: walkSeconds },
    { ...MODES.ride, seconds: rideSeconds },
  ].filter((part) => part.seconds > 0);
  if (parts.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-3 gap-0.75 overflow-hidden rounded-full">
        {parts.map((part) => (
          // However short a part is, it shows.
          <span
            key={part.name}
            className={cn('min-w-1', part.bar)}
            style={{ flexGrow: part.seconds, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap justify-between gap-x-4 text-sm/5 font-medium">
        {parts.map((part) => (
          <li key={part.name} className="flex items-center gap-1.5">
            <span className={part.tint}>
              <RecordingIcon name={part.icon} className="size-4" />
            </span>
            {part.name} {rideTimeText(part.seconds)}
          </li>
        ))}
      </ul>
    </div>
  );
}
