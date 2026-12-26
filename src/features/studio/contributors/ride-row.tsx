import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { duration, kilometres } from './contribution-format';
import { WalkIcon } from './recording-icons';
import { rideName } from './recording-pins';
import type { Stretch } from './recording-stretches';
import { VehicleIcon } from './vehicle-icon';

interface RideRowProps {
  stretch: Stretch;
  vehicle: string | null;
  /** Where each ride may be used on its own; absent where the recording has one ride to use. */
  onUse?: () => void;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  /** This ride is the one lit on the map. */
  isLit: boolean;
  /** Pointed at or focused: lights the ride on the map. Null once it is not. */
  onHighlight: (piece: number | null) => void;
}

/** One walk or ride of a recording, in the order they came (5457:8661). */
export function RideRow({
  stretch: { mode, piece, ride, metres, milliseconds, line },
  vehicle,
  onUse,
  isStarting,
  isLit,
  onHighlight,
}: RideRowProps) {
  const isRide = mode === 'ride';
  const name = isRide ? rideName(ride) : 'Walk';
  const facts = onUse ? kilometres(metres) : `${kilometres(metres)} · ${duration(milliseconds)}`;
  const light = isRide && onUse ? () => onHighlight(piece) : undefined;
  const dim = light && (() => onHighlight(null));
  return (
    <li
      onPointerEnter={light}
      onPointerLeave={dim}
      onFocus={light}
      onBlur={dim}
      className={cn(
        'flex h-11 items-center gap-2 rounded-xl border pr-1.5 pl-2.5',
        isLit
          ? 'border-para-border-selected bg-para-surface-selected'
          : 'border-transparent bg-bg-surface-secondary',
      )}
    >
      <span className="size-5 shrink-0 text-text-primary *:size-full">
        {isRide ? <VehicleIcon vehicle={vehicle} /> : <WalkIcon />}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5 text-sm/5">
        <span className="font-semibold text-text-primary">{name}</span>
        <span className="text-text-tertiary">{facts}</span>
      </span>
      {isRide && onUse && line && (
        // Named with its ride, as several sit together; the visible word starts the name.
        <Button
          variant="secondary"
          size="small"
          label="Use"
          aria-label={`Use ${name}`}
          disabled={isStarting}
          onClick={onUse}
        />
      )}
      {!(isRide && line) && (
        <span className="text-xs/4 text-text-tertiary">{isRide ? 'Too short' : 'Left out'}</span>
      )}
    </li>
  );
}
