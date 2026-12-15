import { HEAD_FIRST, type WayRule } from './departures';

/**
 * The way round a page's route list holds (useSavedRoutes): `way`, the rule for the list open, and
 * `startList`, which a new list calls to take the page's rule as it stands then and hold it, so no
 * later fix of the commuter's place turns a card under the finger.
 */
export interface HeldWay {
  way: WayRule;
  startList: () => WayRule;
}

/** A page with no rule of its own (the studio): every list goes as each route was drawn. */
export const HEAD_FIRST_HELD: HeldWay = { way: HEAD_FIRST, startList: () => HEAD_FIRST };
