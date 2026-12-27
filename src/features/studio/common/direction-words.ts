import { TRANSPORT_MODE_LABEL } from '@/features/routes/cards/route-modes';
import { railLineOf, type Direction } from '@/features/routes/model/routes';
import { vehicleOf } from '@/features/routes/model/vehicles';

import { MODES } from '../panels/mode-labels';

/** What a direction rides, in words; undefined where its mode is not set. */
export function modeWord(direction: Direction): string | undefined {
  const vehicle = vehicleOf(direction);
  if (vehicle && !railLineOf(direction)) return TRANSPORT_MODE_LABEL[vehicle];
  return MODES.find((m) => m.value === direction.route?.mode)?.label;
}

/** A length to a tenth of a kilometre: "6.8 km". */
export const kmWords = (metres: number): string => `${(metres / 1000).toFixed(1)} km`;

/** How big a drawn line is: "4 points · 2.6 km". */
export const sizeWords = (points: number, metres: number): string =>
  `${points} ${points === 1 ? 'point' : 'points'} · ${kmWords(metres)}`;
