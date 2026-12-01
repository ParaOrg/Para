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

/**
 * Moves the studio to another address of its own, one step in the history, and tells every hook
 * that reads it (the map switch's, the view's) as Back would.
 */
export function goToStudioAddress(search: string): void {
  const url = new URL(window.location.href);
  url.search = search;
  window.history.pushState(null, '', url);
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

/** Whether the switch asked for the focus on the view it opens. */
let isSwitchFocusAsked = false;

/**
 * Asked by the map switch as it moves between a map and the page: the band the keyboard was in
 * goes out of reach (inert) as the other band shows, so the focus is put back on the switch there.
 */
export function askSwitchFocus(): void {
  isSwitchFocusAsked = true;
}

/** Whether the switch asked for the focus since the view last changed; the ask is spent. */
export function takeSwitchFocus(): boolean {
  const wasAsked = isSwitchFocusAsked;
  isSwitchFocusAsked = false;
  return wasAsked;
}
