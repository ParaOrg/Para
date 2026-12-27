import { LOOP_CLOSED_M } from '@/features/routes/model/routes';

import type { Place } from './places';
import { ENDS_TAKEN, LOOP_TAKEN } from '../data/route-save-input';

/**
 * Why the save panel refuses a save, before it writes anything: pure, so
 * tests/unit/save-checks-test.mjs can hold the sentences and their order.
 */

/** A field of the form a refusal is about, by the studio's word for it. */
export type RefusedField = 'origin' | 'destination' | 'via' | 'ikot-name';

/** Why a save cannot go. */
export interface SaveRefusal {
  /** The sentence. */
  text: string;
  /** The fields to change, the sentence under the last of them; none when it is about the line. */
  fields: readonly RefusedField[];
}

/** What the refusals read from the form. */
interface SaveCheck {
  headId: string;
  tailId: string;
  /** The places of the two picked boxes, when known. */
  headPlace: Place | undefined;
  tailPlace: Place | undefined;
  /** Another route already runs between these ends (Edit route). */
  endsTaken: boolean;
  /** Head and tail swapped (Edit route), which would turn the route round. */
  turnedRound: boolean;
}

/** Why the save cannot go, in the panel's words and order; null to go ahead. */
export function saveRefusal(check: SaveCheck): SaveRefusal | null {
  if (!check.headId || !check.tailId) {
    return {
      text: 'Pick the place at each end. The route is named after them.',
      fields: [
        ...(check.headId ? [] : ['origin' as const]),
        ...(check.tailId ? [] : ['destination' as const]),
      ],
    };
  }
  if (check.headPlace && check.headPlace === check.tailPlace) {
    return { text: 'The two ends have to be different places.', fields: ['destination'] };
  }
  if (check.endsTaken) return { text: ENDS_TAKEN, fields: ['via'] };
  if (check.turnedRound) {
    return {
      text: 'The ends are the other way round. This route’s directions keep their way round, so change one end at a time.',
      fields: [],
    };
  }
  return null;
}

/** What the refusals read from an ikot's form. */
interface LoopSaveCheck {
  signboard: string;
  /** From the line's first point to its last, in metres. */
  gapM: number;
  /** How many places the line passes: its trip needs somewhere to start and somewhere to go. */
  placesCount: number;
  /** Another ikot already has this signboard and via. */
  signboardTaken: boolean;
  /** Drawn with a finger, whose tap on the start point selects it and closes nothing. */
  isFinger: boolean;
}

/** Why an ikot cannot be saved, in the panel's words and order; null to go ahead. */
export function loopSaveRefusal(check: LoopSaveCheck): SaveRefusal | null {
  if (check.signboard.trim() === '') {
    return {
      text: 'An ikot is called by its Ikot name: write what the jeep says, like UP – Ikot.',
      fields: ['ikot-name'],
    };
  }
  if (check.gapM > LOOP_CLOSED_M) {
    const howToClose = check.isFinger
      ? 'drag its last point onto the start point'
      : 'click the start point with Snap or Draw on';
    return {
      text: `An ikot ends where it began. This line ends ${Math.round(check.gapM)} m from its start: go back to the map and ${howToClose}.`,
      fields: [],
    };
  }
  if (check.placesCount < 2) {
    return {
      text: 'An ikot needs at least two places on it, so its trip has somewhere to start and somewhere to go.',
      fields: [],
    };
  }
  if (check.signboardTaken) return { text: LOOP_TAKEN, fields: ['ikot-name'] };
  return null;
}

/** Said over the saves of a route whose vehicle is still to be chosen, once nothing else is wrong. */
export const NO_VEHICLE: SaveRefusal = {
  text: 'Choose the vehicle to save this route.',
  fields: [],
};

const FIELD_WORD = {
  origin: 'origin',
  destination: 'destination',
  via: 'via',
  'ikot-name': 'Ikot name',
} satisfies Record<RefusedField, string>;

/** What the saves say while a refusal keeps them off: the field to fix, or, with none, the reason. */
export function fixWords({ text, fields }: SaveRefusal): string {
  if (fields.length === 0) return text;
  return `Fix the ${fields.map((field) => FIELD_WORD[field]).join(' and the ')} to save this route.`;
}
