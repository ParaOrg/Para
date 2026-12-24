import type { ComponentType } from 'react';

import {
  BusIcon,
  EJeepIcon,
  FerryIcon,
  JeepneyIcon,
  TrainIcon,
  UvExpressIcon,
} from '@/shared/ui/route-icons';

import { isContributionVehicle, type ContributionVehicle } from './contribution-format';
import { RecordIcon } from './recording-icons';

/** Each kind's drawing; the ones Para has none for share the recording's own. */
const ICON: Record<ContributionVehicle, ComponentType> = {
  jeep: JeepneyIcon,
  e_jeep: EJeepIcon,
  uv_express: UvExpressIcon,
  bus: BusIcon,
  train: TrainIcon,
  ferry: FerryIcon,
  tricycle: RecordIcon,
  other: RecordIcon,
};

interface VehicleIconProps {
  /** The contribution's own word for its ride; null where none was said. */
  vehicle: string | null;
}

/** What a recording was ridden in, drawn; the words beside it say it too. */
export function VehicleIcon({ vehicle }: VehicleIconProps) {
  const Icon = vehicle !== null && isContributionVehicle(vehicle) ? ICON[vehicle] : RecordIcon;
  return <Icon />;
}
