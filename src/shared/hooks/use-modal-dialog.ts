import { useEffect, useRef, type RefObject } from 'react';

/**
 * Opens a native `<dialog>` as a modal while its component is mounted: the page behind is inert,
 * so Tab stays in it, and focus goes back to where it was when it closes. `isSelfFocused` puts
 * the focus on the dialog itself rather than on its first control.
 */
export function useModalDialog({
  isSelfFocused = false,
} = {}): RefObject<HTMLDialogElement | null> {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isSelfFocusedAtOpen = useRef(isSelfFocused);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    if (isSelfFocusedAtOpen.current) dialog.focus();
    return () => {
      // Closed first, so the page behind can take the focus again. Given back only when it is
      // still ours to give: nothing else has claimed it, and the opener is still on the page.
      if (dialog.open) dialog.close();
      const now = document.activeElement;
      if ((now === null || now === document.body || dialog.contains(now)) && opener?.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);

  return dialogRef;
}
