import type { ReactNode, SyntheticEvent } from 'react';

import { coarse } from '@/features/routes/map/map-view';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

/**
 * The panel's look: `card` is the Figma card the sign-in and the reset link's screens wear
 * (4618:10356); `panel` is the look the other account dialogs keep until they are drawn.
 */
type AuthDialogLook = 'panel' | 'card';

const LOOK = {
  panel:
    'm-auto w-[calc(100%-3rem)] max-w-112 rounded-2xl bg-para-surface-raised p-6 font-sn-pro shadow-large outline-none backdrop:bg-para-surface-scrim/45',
  card: 'm-auto w-[calc(100%-2rem)] max-w-112 overflow-clip rounded-2xl bg-surface font-sn-pro text-content-primary outline-none backdrop:bg-para-surface-scrim/45',
} satisfies Record<AuthDialogLook, string>;

interface AuthDialogProps {
  /** The id of the dialog's heading, its accessible name. */
  labelledBy: string;
  /** What Escape does; without it, Escape leaves the dialog open (a sign-in the page needs). */
  onDismiss?: () => void;
  look?: AuthDialogLook;
  children: ReactNode;
}

/**
 * The studio's sign-in and password panels, as modal dialogs: the page behind
 * is inert, so Tab stays in the panel, and focus goes back to where it was when
 * the panel closes.
 */
export function AuthDialog({ labelledBy, onDismiss, look = 'panel', children }: AuthDialogProps) {
  // showModal focuses the first field, which on touch would open the keyboard unasked: there the
  // dialog itself takes the focus, as the panels' own autoFocus intends.
  const dialogRef = useModalDialog({ isSelfFocused: coarse });

  // Escape is the dialog's own cancel: the panel decides whether it closes.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onDismiss?.();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onCancel={handleCancel}
      className={LOOK[look]}
    >
      {children}
    </dialog>
  );
}
