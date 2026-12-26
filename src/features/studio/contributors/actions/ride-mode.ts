import type { TransportMode } from '@/features/routes/model/routes';

import {
  isContributionVehicle,
  vehicleName,
  type ContributionVehicle,
} from '../contribution-format';

/**
 * The mode a route begun from each ride is given. A train and a ferry have none: their lines come in
 * by an import, with their stations, and one drawn here would stop nowhere (mode-choices.ts).
 */
const MODE_OF_RIDE: Record<ContributionVehicle, TransportMode | null> = {
  jeep: 'jeepney',
  e_jeep: 'e_jeepney',
  uv_express: 'uv_express',
  bus: 'bus',
  tricycle: 'tricycle',
  train: null,
  ferry: null,
  other: null,
};

/** The mode a recording's ride is, or null: none said, or none Para draws a route with. */
export const modeOfRide = (ride: string | null): TransportMode | null =>
  ride !== null && isContributionVehicle(ride) ? MODE_OF_RIDE[ride] : null;

/** Under the Transportation mode while a route is drawn from a recording. */
export function modeHint(ride: string | null, mode: TransportMode): string | undefined {
  const own = modeOfRide(ride);
  if (own !== null) return own === mode ? 'From the recording. You can change it.' : undefined;
  return ride === null || ride === 'other'
    ? 'The recording does not say. Choose the one you know.'
    : `The recording says ${vehicleName(ride)}. Choose the one you know.`;
}
