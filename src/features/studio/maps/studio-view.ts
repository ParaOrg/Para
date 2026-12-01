import * as z from 'zod/mini';

import type { StudioMapName } from './studio-map';

/**
 * What /studio/ shows over its map: the map itself, or a page that covers it, the OSM routes
 * table (`?view=osm-routes`). The map stays mounted under a page, so its camera and a half-drawn
 * line are where they were when the editor comes back.
 */
export type StudioView = 'map' | 'osm-routes';

const pageViewSchema = z.enum(['osm-routes']);

/** The view the address asks for (`?view=`); anything else is the map. */
export function studioViewFromSearch(search: string): StudioView {
  const parsed = pageViewSchema.safeParse(new URLSearchParams(search).get('view'));
  return parsed.success ? parsed.data : 'map';
}

/** Said on `window` when the studio moves to another address itself, as `popstate` is on Back. */
export const STUDIO_ADDRESS_EVENT = 'studio-address';

/** The history step of a move the map switch made between a map and a page. */
const SWITCH_MOVE = { studioSwitchMove: true } as const;

/**
 * Whether a history step is one the map switch made between a map and a page: the band the
 * keyboard was in goes out of reach (inert) as the other shows, so the focus goes to the switch
 * there. Carried by the step itself, so it holds for that step and no other.
 */
export function isSwitchMove(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'studioSwitchMove' in state;
}

interface StudioMoveOptions {
  /** The map switch made the move, between a map and a page (isSwitchMove). */
  isSwitchMove?: boolean;
}

/**
 * Moves the studio to another address of its own, one step in the history, and tells every hook
 * that reads it (the map switch's, the view's) as Back would.
 */
export function goToStudioAddress(
  search: string,
  { isSwitchMove = false }: StudioMoveOptions = {},
): void {
  const url = new URL(window.location.href);
  url.search = search;
  window.history.pushState(isSwitchMove ? SWITCH_MOVE : null, '', url);
  window.dispatchEvent(new Event(STUDIO_ADDRESS_EVENT));
}

/** The address of a map, with nothing of a page's left in it. */
export function mapAddress(map: StudioMapName): string {
  return `?map=${map}`;
}

/**
 * The address of the OSM routes page, its table at its defaults, keeping the map it was opened
 * from: that map is the one under the page, and the one Back returns to.
 */
export function osmRoutesAddress(from: StudioMapName): string {
  return `?map=${from}&view=osm-routes`;
}
