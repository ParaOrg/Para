import { useLayoutEffect, type RefObject } from 'react';

/** How far the panel stands over its button, and off the screen's edges. */
const GAP = 12;
const EDGE = 16;

/**
 * Stands the dialog holding `contentRef` over the button that opened it, in line with the button's
 * outer side, and keeps it there as the window resizes. Said in CSS variables, so that a phone,
 * where the dialog is a sheet, can leave them alone (StudioDialog's `beside`).
 */
export function useBesideButton(
  contentRef: RefObject<HTMLElement | null>,
  buttonRef: RefObject<HTMLElement | null>,
): void {
  useLayoutEffect(() => {
    const place = () => {
      const dialog = contentRef.current?.closest('dialog');
      const button = buttonRef.current?.getBoundingClientRect();
      if (!dialog || !button) return;
      const isAtRight = button.left + button.width / 2 > window.innerWidth / 2;
      const { style } = dialog;
      style.setProperty('--beside-left', isAtRight ? 'auto' : `${button.left}px`);
      style.setProperty(
        '--beside-right',
        isAtRight ? `${window.innerWidth - button.right}px` : 'auto',
      );
      style.setProperty('--beside-bottom', `${window.innerHeight - button.top + GAP}px`);
      style.setProperty('--beside-room', `${button.top - GAP - EDGE}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [contentRef, buttonRef]);
}
