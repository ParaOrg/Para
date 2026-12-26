import {
  useEffect,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';

import { coarse } from '@/features/routes/map/map-view';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';
import { cn } from '@/shared/utils/cn';

/**
 * Where a window stands on a computer or a tablet, and how wide: in the middle, or `beside` the
 * button that opened it, whose place it is given in variables (use-beside-button.ts).
 */
const PLACE = {
  card: 'sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-100 sm:p-6',
  confirm: 'sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-112 sm:p-5',
  question: 'sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-112 sm:p-6',
  settings: 'sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-120 sm:p-6',
  beside:
    'sm:top-auto sm:right-(--beside-right) sm:bottom-(--beside-bottom) sm:left-(--beside-left) sm:m-0 sm:max-h-(--beside-room) sm:w-90 sm:p-4',
} satisfies Record<string, string>;

interface StudioDialogProps {
  /** The id of the dialog's heading, its accessible name. */
  labelledBy: string;
  /** The id of the words read with the name, where the dialog only says something. */
  describedBy?: string;
  /** What Escape does; without it, Escape leaves the dialog open (a sign-in the page needs). */
  onDismiss?: () => void;
  /** Told once it is shut, however it was: a second Escape in a row shuts it unasked. */
  onClosed?: (dialog: HTMLDialogElement) => void;
  place?: keyof typeof PLACE;
  /** Whether the page behind is dimmed: not at the studio's front door, where the map is shown. */
  isDimmed?: boolean;
  /** What takes the focus on opening; without it the first control does, or on touch the dialog. */
  startsAtRef?: RefObject<HTMLElement | null>;
  testId?: string;
  children: ReactNode;
}

/**
 * The studio's window (Figma 63:6, 82:1193): a card in the middle of a computer or a tablet, a
 * sheet at the foot of a phone, with the handle a sheet is known by. A modal dialog: the page
 * behind is inert, so Tab stays in it, and focus goes back to where it was when it closes.
 */
export function StudioDialog({
  labelledBy,
  describedBy,
  onDismiss,
  onClosed,
  place = 'card',
  isDimmed = true,
  startsAtRef,
  testId,
  children,
}: StudioDialogProps) {
  // showModal focuses the first field, which on touch would open the keyboard unasked: there the
  // dialog itself takes the focus.
  const dialogRef = useModalDialog({ isSelfFocused: coarse });

  // After useModalDialog's, which opens the dialog: nothing in a shut one takes the focus.
  useEffect(() => startsAtRef?.current?.focus(), [startsAtRef]);

  // Escape is the dialog's own cancel: the panel decides whether it closes.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onDismiss?.();
  };
  const handleClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!event.currentTarget.open) onClosed?.(event.currentTarget);
  };
  // The key itself goes no further, so a card behind, which closes on Escape too, stays open.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') event.stopPropagation();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      data-testid={testId}
      onCancel={handleCancel}
      onClose={handleClose}
      onKeyDown={handleKeyDown}
      className={cn(
        'mx-0 mt-auto mb-0 max-h-[calc(100dvh-1.5rem)] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-para-surface-default px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] font-sn-pro text-para-text-primary shadow-large outline-none',
        'sm:rounded-2xl',
        isDimmed ? 'backdrop:bg-para-surface-scrim/50' : 'backdrop:bg-transparent',
        PLACE[place],
      )}
    >
      <span
        aria-hidden
        className="mx-auto mb-4 block h-1 w-10 rounded-full bg-para-border-strong sm:hidden"
      />
      {children}
    </dialog>
  );
}
