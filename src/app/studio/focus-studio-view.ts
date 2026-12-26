import type { SwitchOption } from '@/features/studio';

/**
 * Puts the focus on the bar's view control that shows: the switch's radio for `option` (the
 * checked one when none is named) on a computer, the views menu's button on a phone, where the
 * switch is hidden. While a line is drawn a phone hides the bar as well: the focus goes to the way
 * out of the card that stands there (DrawHeader).
 */
export function focusStudioView(bar: HTMLElement | null, option?: SwitchOption): void {
  if (!bar) return;
  const radio = bar.querySelector<HTMLInputElement>(
    option ? `input[value="${option}"]` : 'input:checked',
  );
  if (radio?.checkVisibility()) {
    radio.focus();
    return;
  }
  const viewsMenu = bar.querySelector<HTMLButtonElement>('[data-views-menu]');
  if (viewsMenu?.checkVisibility()) viewsMenu.focus();
  else document.querySelector<HTMLButtonElement>('[data-draw-close]')?.focus();
}

/**
 * Whether a move between the map and a page leaves the focus where it is: on a control of the bar
 * that shows and is not a view other than the current one (the switch's radio just chosen, the
 * views menu's button, the account), on the page just opened (a drawer it focused), or in an
 * open dialog (the account's). Anywhere else (the body, the map gone inert under the page, the page
 * gone, a radio a phone's width hides) it goes to the view control.
 */
export function isFocusKept(
  active: Element | null,
  bar: HTMLElement | null,
  page: HTMLElement | null,
): boolean {
  if (!active || active === document.body || active.closest('[inert]')) return false;
  if (page?.contains(active)) return true;
  if (active.closest('dialog[open]')) return true;
  if (!bar?.contains(active) || !active.checkVisibility()) return false;
  return !(active instanceof HTMLInputElement && active.type === 'radio' && !active.checked);
}
