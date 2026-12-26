import { cn } from '@/shared/utils/cn';

import { isContributionVehicle, type ContributionVehicle } from './contribution-format';
import { VehicleIcon } from './vehicle-icon';

const NOT_SAID = 'bg-para-surface-sunken text-para-icon-secondary';

/** Each ride in its own colours on Para's cards; the ones Para has no card for, in grey. */
const LOOK: Record<ContributionVehicle, string> = {
  jeep: 'bg-card-jeep-surface text-card-jeep-on-surface',
  e_jeep: 'bg-card-ejeep-surface text-card-ejeep-on-surface',
  uv_express: 'bg-card-uv-express-surface text-card-uv-express-on-surface',
  bus: 'bg-card-bus-surface text-card-bus-on-surface',
  train: 'bg-para-surface-sunken text-para-icon-primary',
  ferry: 'bg-map-ferry-surface text-para-text-inverse',
  tricycle: NOT_SAID,
  other: NOT_SAID,
};

interface VehicleTileProps {
  /** The contribution's own word for its ride; null where none was said. */
  vehicle: string | null;
}

/** What a recording was ridden in, drawn on a tile of the ride's colour; the words beside it say it too. */
export function VehicleTile({ vehicle }: VehicleTileProps) {
  const look = vehicle !== null && isContributionVehicle(vehicle) ? LOOK[vehicle] : NOT_SAID;
  return (
    <span
      aria-hidden
      className={cn('grid size-10 shrink-0 place-items-center rounded-xl *:size-6', look)}
    >
      <VehicleIcon vehicle={vehicle} />
    </span>
  );
}
