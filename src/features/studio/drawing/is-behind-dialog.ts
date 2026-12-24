/**
 * Whether the drawing is out of reach behind a dialog: a modal one, or one the page is made inert
 * for. The keys are heard on the window, so a key pressed in the dialog reaches them all the same,
 * and must not edit what it covers. Asked at the key, so no dialog has to say it is open.
 */
export const isBehindDialog = (): boolean =>
  document.querySelector('dialog:modal, [inert] [data-draw-strip]') !== null;
