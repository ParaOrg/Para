import { useEffect, useRef, type ReactNode, type RefObject } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useBackLayer } from '@/shared/hooks/use-back-layer';
import { useDialogFocus } from '@/shared/hooks/use-dialog-focus';
import { useEscape } from '@/shared/hooks/use-escape';
import { useTabLoop } from '@/shared/hooks/use-tab-loop';
import { CloseIcon } from '@/shared/ui/route-icons';

import { usePullDown } from './use-pull-down';

/** A second tap within this is the first one's double. */
const DOUBLE_TAP_MS = 300;

interface SheetProps {
  /** It asks something that must be answered: an alert dialog. */
  isQuestion?: boolean;
  /** The id of its heading. */
  labelledBy: string;
  /** The id of the line under the heading, for a question. */
  describedBy?: string;
  /** Its ✕, Escape, the phone's Back, a tap outside it, or a pull down on its grabber. */
  onClose: () => void;
  /** Where focus goes as it opens; the sheet itself without one. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * A small sheet at the screen's foot (3b to 3f, 5449:7983): its grabber and what it holds, taller
 * than the screen only by scrolling inside. A dialog: it holds the keyboard while it is open, and
 * gives focus back as it closes.
 */
export function Sheet({
  isQuestion = false,
  labelledBy,
  describedBy,
  onClose,
  initialFocusRef,
  children,
}: SheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  useDialogFocus(sheetRef, false);
  // After useDialogFocus has noted where focus was.
  useEffect(() => initialFocusRef?.current?.focus({ preventScroll: true }), [initialFocusRef]);
  useEscape(onClose);
  useBackLayer(true, onClose);
  useTabLoop(sheetRef, 'button:not([tabindex="-1"]), input, textarea');
  useTapOutside(sheetRef, onClose);
  const pull = usePullDown(onClose);

  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end bg-surface-transparent font-sn-pro">
      <section
        ref={sheetRef}
        role={isQuestion ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-env(safe-area-inset-top)-1.5rem)] flex-col rounded-t-4xl bg-surface text-content-primary shadow-bottom-sheet-top-shadow transition-[translate] duration-gentle ease-enter outline-none motion-reduce:transition-none starting:translate-y-full"
      >
        <div
          aria-hidden
          {...pull}
          className="flex shrink-0 touch-none justify-center rounded-t-4xl pt-2.5 pb-4"
        >
          <span className="h-1.25 w-9 rounded-full bg-border-secondary" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-[max(2.125rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </section>
    </div>
  );
}

interface SheetHeaderProps {
  id: string;
  title: string;
  onClose: () => void;
}

/** A sheet's title with its ✕ beside it. */
export function SheetHeader({ id, title, onClose }: SheetHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 id={id} className="min-w-0 flex-1 text-xl/7 font-bold">
        {title}
      </h2>
      <IconButton icon={<CloseIcon />} label="Close" size="small" tooltip="top" onClick={onClose} />
    </div>
  );
}

/** Calls `onTap` for a tap anywhere but `ref`, on the tap's click, so it presses nothing else. */
function useTapOutside(ref: RefObject<HTMLElement | null>, onTap: () => void): void {
  const latest = useRef(onTap);
  useEffect(() => {
    latest.current = onTap;
  });
  useEffect(() => {
    // Not the tap that opened the sheet, still on its way up, nor a double tap's second.
    const listensFrom = performance.now() + DOUBLE_TAP_MS;
    const handleClick = (event: MouseEvent) => {
      if (event.timeStamp < listensFrom) return;
      // The path the tap took, not where its target is now: Clear is gone once it is pressed.
      if (ref.current && event.composedPath().includes(ref.current)) return;
      latest.current();
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [ref]);
}
