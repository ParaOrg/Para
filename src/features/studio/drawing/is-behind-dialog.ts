/**
 * Whether the drawing is out of reach behind a dialog: a modal one, one that says it is (the Map
 * Style card, until it starts to leave), or one the page is made inert for. The keys are heard on
 * the window, so a key pressed in the dialog reaches them all the same, and must not edit what it
 * covers. Asked at the key, so no dialog has to say it is open.
 */
export const isBehindDialog = (): boolean =>
  document.querySelector(
    'dialog:modal, [role="dialog"][aria-modal="true"]:not([inert]), [inert] [data-draw-strip]',
  ) !== null;
