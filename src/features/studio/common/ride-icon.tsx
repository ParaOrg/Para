import type { ComponentType } from 'react';

import type { TransportMode } from '@/features/routes/model/routes';
import {
  BusIcon,
  EJeepIcon,
  FerryIcon,
  JeepneyIcon,
  TrainIcon,
  UvExpressIcon,
} from '@/shared/ui/route-icons';

/** Each mode's drawing. A tricycle, which has none, shows the jeep. */
const ICON = {
  jeepney: JeepneyIcon,
  e_jeepney: EJeepIcon,
  uv_express: UvExpressIcon,
  bus: BusIcon,
  p2p: BusIcon,
  tricycle: JeepneyIcon,
  lrt: TrainIcon,
  mrt: TrainIcon,
  ferry: FerryIcon,
  busway: BusIcon,
} satisfies Record<TransportMode, ComponentType>;

interface RideIconProps {
  /** Null while a route's ride is not set, which shows the jeep. */
  mode: TransportMode | null | undefined;
}

/** What a route rides, drawn; the words beside it say it too. */
export function RideIcon({ mode }: RideIconProps) {
  const Icon = ICON[mode ?? 'jeepney'];
  return <Icon />;
}
