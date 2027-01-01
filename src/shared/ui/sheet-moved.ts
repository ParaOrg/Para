/** Said on `[data-dock-host]` each time a sheet over the map is placed (tellSheetMoved). */
export const SHEET_MOVED = 'para:sheet-moved';

const lastMoved = new WeakMap<HTMLElement, HTMLElement>();

/**
 * Tells the page that `sheet` was just placed, by a finger or at a rest it may glide to. What
 * follows it there (the map's camera, sheet-follow.ts) reads where it stands off the sheet itself.
 */
export function tellSheetMoved(host: HTMLElement, sheet: HTMLElement): void {
  lastMoved.set(host, sheet);
  host.dispatchEvent(new Event(SHEET_MOVED));
}

/** The sheet last placed on `host`: the one on show, if it is still there. */
export const sheetLastMoved = (host: HTMLElement): HTMLElement | null =>
  lastMoved.get(host) ?? null;
