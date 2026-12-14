import type { LngLat } from '@/shared/utils/geo';

import { boxFor, type Place } from './places';

/**
 * The lines of the save panel's two end pickers: every place, and under a place
 * with several terminals each of them by its ground name, so a route can end at
 * the one its jeeps use. Pure, so tests/unit/places-test.mjs can hold them.
 */

/** One line of an end picker: a place, or one terminal of a place that has several. */
export interface EndChoice {
  /** The option's value: the place's key, or the terminal's own id. */
  value: string;
  label: string;
}

/** Between a place and its terminal in a picker line: "Cubao ▸ Cubao Mercury". */
const TERMINAL_MARK = ' ▸ ';

/** A place's terminals a picker lists one by one: none when it has one or none. */
function terminalsToPick(place: Place) {
  return place.terminals.length > 1 ? place.terminals : [];
}

/** Every line of a picker, in the places' order, each place's terminals after it. */
export function endChoices(places: Place[]): EndChoice[] {
  return places.flatMap((place) => [
    { value: place.key, label: place.label },
    ...terminalsToPick(place).map((t) => ({
      value: t.id,
      label: `${place.label}${TERMINAL_MARK}${t.name}`,
    })),
  ]);
}

/**
 * The line a picked box shows as: its own when it is one of its place's
 * several terminals, else its place's; '' for none.
 */
export function choiceOfBox(place: Place | undefined, boxId: string): string {
  if (!place) return '';
  return terminalsToPick(place).some((t) => t.id === boxId) ? boxId : place.key;
}

/**
 * The box a picked line stands on: the terminal picked, or for a place the box
 * `boxFor` finds nearest that end of the line; '' for no such line.
 */
export function boxOfChoice(places: Place[], value: string, to: LngLat | undefined): string {
  const terminal = places.flatMap(terminalsToPick).find((t) => t.id === value);
  if (terminal) return terminal.id;
  const place = places.find((p) => p.key === value);
  return place ? boxFor(place, to) : '';
}
