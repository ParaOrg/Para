/** Over how many px below the screen's top a sheet's handle fades, and comes back. */
export const TOP_FADE_PX = 64;

/** What stands between the status bar and the first thing in a sheet at the top, its handle gone. */
const TOP_GAP_PX = 12;

/**
 * Said on `[data-dock-host]` as a sheet comes to the screen's top (`data-at-top`) or leaves it: the
 * phone's status bar takes the sheet's colour then (status-bar.ts).
 */
export const SHEET_AT_TOP = 'para:sheet-at-top';

/**
 * How near the screen's top a sheet standing `topPx` below it is: 0 from TOP_FADE_PX down, 1 at the
 * top. With less motion asked for there is nothing between: at the top, or not.
 */
export function nearTop(topPx: number, isReduced: boolean): number {
  if (topPx <= 0.5) return 1;
  return isReduced ? 0 : Math.max(0, 1 - topPx / TOP_FADE_PX);
}

/** A sheet's own handle (BottomSheet): the keyboard's and the screen reader's. */
export const HANDLE = '[data-testid="dock-handle"]';

/** The sheet's own handle, drawn: always, or while the keyboard is on it (BottomSheet's `handle`). */
function isHandleDrawn(sheet: HTMLElement): boolean {
  const handle = sheet.querySelector<HTMLElement>(HANDLE);
  return !!handle && handle.offsetHeight > 1;
}

/**
 * Draws `sheet` as near the top as `near` says: its SheetGrabber faded, and what it holds moved
 * (`data-sheet-content`) from under that grabber to TOP_GAP_PX under the status bar. Written on
 * those two alone, never as a variable passed down, which would restyle every row each frame.
 */
export function drawNearTop(sheet: HTMLElement, near: number): void {
  const grabber = sheet.querySelector<HTMLElement>('[data-sheet-grabber]');
  const content = sheet.querySelector<HTMLElement>('[data-sheet-content]');
  sheet.toggleAttribute('data-near-top', near > 0);
  if (near === 0) {
    grabber?.style.removeProperty('opacity');
    for (const el of [grabber, content]) el?.style.removeProperty('translate');
    return;
  }
  // The handle the keyboard is on is drawn over the grabber: nothing is moved up into its place.
  const lift = grabber && !isHandleDrawn(sheet) ? grabber.offsetHeight - TOP_GAP_PX : 0;
  const down = `${near} * (var(--map-safe-top, 0px) - ${Math.max(0, lift)}px)`;
  content?.style.setProperty('translate', `0 calc(${down})`);
  // The grabber stays where it is on the sheet, at its top edge, as it fades.
  grabber?.style.setProperty('translate', `0 calc(-1 * ${down})`);
  grabber?.style.setProperty('opacity', String(1 - near));
}

/** Marks `sheet` at the top or not, and tells `host` when that changes. */
export function markAtTop(sheet: HTMLElement, isAtTop: boolean, host: HTMLElement | null): void {
  if (sheet.hasAttribute('data-at-top') === isAtTop) return;
  sheet.toggleAttribute('data-at-top', isAtTop);
  host?.dispatchEvent(new Event(SHEET_AT_TOP));
}
