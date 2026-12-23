import * as z from 'zod/mini';

import type { ScreenTab } from '../toolbar/toolbar-tabs';

interface ScreenRoute {
  /** The URL's hash while the screen shows: a reload stays on it, and Back leaves it. */
  hash: string;
  /**
   * Where the screen sits in the toolbar's order: moving to a higher one slides right, to a lower
   * one left (tab-motion.ts). Screens side by side share a number and just appear.
   */
  order: number;
  /** The toolbar tab marked while it shows; a screen inside Account has no toolbar. */
  tab?: ScreenTab;
}

/**
 * The contributor page's screens reached by the URL's hash: Record (also with no hash, see
 * RECORD_ADDRESS), Account, History and Account settings inside Account, a ride inside History, and
 * Your agreement, Change password and Delete account inside Account settings. A build with no accounts has History
 * as a tab of its own. A ride's hash carries its id after a slash: `#ride/<id>`.
 */
export const SCREENS = {
  record: { hash: '#record', order: 0, tab: 'record' },
  profile: { hash: '#profile', order: 2, tab: 'account' },
  // Past Account: opened from Account's Your recordings, it slides in from the right.
  history: { hash: '#history', order: 2.5, tab: 'history' },
  // Past History, short of Account settings: opened from History, it slides in from the right.
  ride: { hash: '#ride', order: 2.75 },
  accountSettings: { hash: '#account-settings', order: 3 },
  agreement: { hash: '#agreement', order: 4 },
  changePassword: { hash: '#change-password', order: 4 },
  deleteAccount: { hash: '#delete-account', order: 4 },
} as const satisfies Record<string, ScreenRoute>;

export type ScreenName = keyof typeof SCREENS;

export type ScreenHash = (typeof SCREENS)[ScreenName]['hash'];

/**
 * What Record leaves in the address: nothing, as /contribute/ is its own page and an address with no
 * hash has always been Record there. On a page where no hash is another screen (the map at /), it
 * must be Record's own hash.
 */
const RECORD_ADDRESS = '';

/** What a move to the screen at `hash` writes in the address. */
export const addressOf = (hash: ScreenHash): string =>
  hash === SCREENS.record.hash ? RECORD_ADDRESS : hash;

/** The screen's own hash in a URL's hash: `#ride/<id>` is the ride screen's `#ride`, none Record's. */
export function screenHashOf(hash: string): string {
  if (hash === RECORD_ADDRESS) return SCREENS.record.hash;
  const slash = hash.indexOf('/');
  return slash === -1 ? hash : hash.slice(0, slash);
}

/** The order of the screen at `hash` (any URL hash), or undefined for one that is not a screen. */
export function orderOf(hash: string): number | undefined {
  const own = screenHashOf(hash);
  return Object.values(SCREENS).find((screen) => screen.hash === own)?.order;
}

/**
 * A recording's id: any 128-bit hex id, as the database's uuid column takes it. Not z.uuid()'s
 * RFC check, which an upload made by another app could fail, and its card would then open nothing.
 */
const rideIdSchema = z.guid();

/** The URL hash of the ride screen for the recording `rideId`. */
export const rideHashOf = (rideId: string): string => `${SCREENS.ride.hash}/${rideId}`;

/** The recording a URL's hash opens, or null when it is not a ride's or its id is not one. */
export function rideIdOf(hash: string): string | null {
  const prefix = `${SCREENS.ride.hash}/`;
  if (!hash.startsWith(prefix)) return null;
  const id = rideIdSchema.safeParse(hash.slice(prefix.length));
  return id.success ? id.data : null;
}
