import type { SwitchOption } from '@/features/studio';

/**
 * Puts the focus on the bar's view control that shows: the switch's radio for `option` (the
 * checked one when none is named) on a computer, the views menu's button on a phone, where the
 * switch is hidden.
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
  bar.querySelector<HTMLButtonElement>('[data-views-menu]')?.focus();
}
