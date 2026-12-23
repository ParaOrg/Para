import { optionLookFor, optionTitle, optionWalk } from './option-words';
import { VehicleIcon } from './vehicle-icon';
import { WalkIcon } from './walk-icon';
import type { OneRideOption } from '../model/one-ride-options';
import { vehicleOf } from '../model/vehicles';

interface GoHereOptionProps {
  option: OneRideOption;
  /** "₱13", or "Free"; null while the direction's full line is read, or when it cannot be. */
  fare: string | null;
  /** Another way in the list has the same title: this one's says what its route goes via too. */
  isViaSaid?: boolean;
  onOpen: () => void;
}

/**
 * One way there on one ride (Figma GoHereOption, 5386:2713): what it is and which way it goes,
 * what to look for, its two walks, and its fare. Pressed, it opens its trip. Its words wrap: a
 * commuter reads them off a signboard, so none is cut.
 */
export function GoHereOption({ option, fare, isViaSaid = false, onOpen }: GoHereOptionProps) {
  const vehicle = vehicleOf(option.direction);
  const lookFor = optionLookFor(option);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-start gap-3 border-b border-stroke-secondary px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset"
    >
      <span aria-hidden className="size-7 shrink-0 text-text-primary *:size-full">
        {vehicle && <VehicleIcon vehicle={vehicle} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-break-word">
        <span className="text-base-lower font-semibold text-text-primary">
          {optionTitle(option.direction, isViaSaid)}
        </span>
        {lookFor && <span className="text-sm/5 text-text-secondary">{lookFor}</span>}
        <span className="flex items-start gap-1 text-sm/5 text-text-secondary">
          <WalkIcon />
          <span className="min-w-0">{optionWalk(option)}</span>
        </span>
      </span>
      {fare && (
        <span className="text-base-lower font-semibold whitespace-nowrap text-text-primary">
          {fare}
        </span>
      )}
    </button>
  );
}
