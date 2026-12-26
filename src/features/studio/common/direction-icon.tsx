import { VehicleIcon } from '@/features/routes/cards/vehicle-icon';
import type { Direction } from '@/features/routes/model/routes';
import { vehicleOf } from '@/features/routes/model/vehicles';
import { BusIcon, JeepneyIcon } from '@/shared/ui/route-icons';

interface DirectionIconProps {
  direction: Direction;
}

/** What a direction rides, drawn. A P2P shows the bus, and a tricycle, which has no drawing, the jeep. */
export function DirectionIcon({ direction }: DirectionIconProps) {
  const vehicle = vehicleOf(direction);
  if (vehicle) return <VehicleIcon vehicle={vehicle} />;
  return direction.route?.mode === 'p2p' ? <BusIcon /> : <JeepneyIcon />;
}
