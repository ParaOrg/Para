/** Said on `[data-dock-host]` each time a sheet over the map is placed (tellSheetMoved). */
export const SHEET_MOVED = 'para:sheet-moved';

/** A sheet as last placed. */
interface PlacedSheet {
  sheet: HTMLElement;
  /** By a finger or a mouse holding it, not at a rest it may still glide to. */
  isHeld: boolean;
}

const lastPlaced = new WeakMap<HTMLElement, PlacedSheet>();

/**
 * Tells the page that a sheet was just placed. What follows it there (the map's camera,
 * sheet-follow.ts) reads where it stands off the sheet itself.
 */
export function tellSheetMoved(host: HTMLElement, placed: PlacedSheet): void {
  lastPlaced.set(host, placed);
  host.dispatchEvent(new Event(SHEET_MOVED));
}

/** The sheet last placed on `host`: the one on show, if it is still there. */
export function sheetLastPlaced(host: HTMLElement): PlacedSheet | null {
  return lastPlaced.get(host) ?? null;
}
