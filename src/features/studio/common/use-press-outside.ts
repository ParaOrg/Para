import { useEffect, useRef, type RefObject } from 'react';

/** Hears a press on the page round an open dialog, which the browser gives to the dialog itself. */
export function usePressOutside(
  dialogRef: RefObject<HTMLDialogElement | null>,
  onPress: (() => void) | undefined,
): void {
  const latest = useRef(onPress);
  useEffect(() => {
    latest.current = onPress;
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClick = (event: MouseEvent) => {
      // The dialog's own padding is the dialog too.
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const isInside =
        event.clientX >= left &&
        event.clientX <= right &&
        event.clientY >= top &&
        event.clientY <= bottom;
      if (event.target === dialog && !isInside) latest.current?.();
    };
    dialog.addEventListener('click', handleClick);
    return () => dialog.removeEventListener('click', handleClick);
  }, [dialogRef]);
}
