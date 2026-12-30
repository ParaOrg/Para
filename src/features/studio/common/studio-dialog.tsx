import {
  useEffect,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';

import { useModalDialog } from '@/shared/hooks/use-modal-dialog';
import { cn } from '@/shared/utils/cn';
import { isCoarsePointer } from '@/shared/utils/coarse-pointer';

import { usePressOutside } from './use-press-outside';

/** On a phone a window is a sheet along the foot of the screen. */
const SHEET =
  'mx-0 mt-auto mb-0 max-h-[calc(100dvh-1.5rem)] w-full max-w-none rounded-t-3xl px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-2xl';

/**
 * Where a window stands on a computer or a tablet, and how wide: in the middle, or `beside` the
 * button that opened it, whose place it is given in variables (use-beside-button.ts). A `question`
 * is a card in the middle of a phone too. The `collection` is as large as the screen lets it be, and
 * scrolls inside.
 */
const PLACE = {
  card: SHEET + ' sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-100 sm:p-6',
  question:
    'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-3rem)] max-w-112 rounded-2xl p-6 sm:w-112',
  settings: SHEET + ' sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:w-120 sm:p-6',
  collection:
    'mx-0 mt-auto mb-0 h-[calc(100dvh-3.5rem)] max-h-none w-full max-w-none rounded-t-3xl pt-2 open:flex open:flex-col sm:m-auto sm:h-[min(50rem,calc(100dvh-2rem))] sm:w-[min(73.5rem,calc(100%-4rem))] sm:rounded-2xl sm:pt-0',
  beside:
    SHEET +
    ' sm:top-auto sm:right-(--beside-right) sm:bottom-(--beside-bottom) sm:left-(--beside-left) sm:m-0 sm:max-h-(--beside-room) sm:w-90 sm:p-4',
} satisfies Record<string, string>;

/** How a window arrives: a phone's sheet slides up, and a card grows into its place as it fades in. */
const ARRIVAL_TIME =
  'transition-[translate,scale,opacity] duration-gentle ease-enter motion-reduce:transition-none ';
const SHEET_ARRIVAL =
  ARRIVAL_TIME + 'max-sm:starting:translate-y-full sm:starting:scale-95 sm:starting:opacity-0';
const CARD_ARRIVAL = ARRIVAL_TIME + 'starting:scale-95 starting:opacity-0';
/** The dimmed page behind fades with it. */
const DIM_ARRIVAL =
  'backdrop:transition-opacity backdrop:duration-gentle backdrop:ease-enter motion-reduce:backdrop:transition-none starting:backdrop:opacity-0';

interface StudioDialogProps {
  /** The id of the dialog's heading, its accessible name. */
  labelledBy: string;
  /** The id of the words read with the name, where the dialog only says something. */
  describedBy?: string;
  /**
   * What Escape does, and a press outside a question; without it, Escape leaves the dialog open (a
   * sign-in the page needs).
   */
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
 * sheet at the foot of a phone, with the handle a sheet is known by, unless it asks a question. A
 * modal dialog: the page behind is inert, so Tab stays in it, and focus goes back to where it was
 * when it closes.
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
  const dialogRef = useModalDialog({ isSelfFocused: isCoarsePointer });

  // After useModalDialog's, which opens the dialog: nothing in a shut one takes the focus.
  useEffect(() => startsAtRef?.current?.focus(), [startsAtRef]);

  usePressOutside(dialogRef, place === 'question' ? onDismiss : undefined);

  // At the front door the window is the page itself, and one that takes another's place stands
  // where that one stood: neither arrives, or the page behind would brighten and dim again. The one
  // before is still up while this one is first drawn. A question comes on top of a window.
  const [isTakingOver] = useState(() => document.querySelector('dialog:modal') !== null);
  const isFrontDoor = !isDimmed && place === 'card';
  const isArriving = place === 'question' || !(isFrontDoor || isTakingOver);

  // Escape is the dialog's own cancel: the panel decides whether it closes.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onDismiss?.();
  };
  // Closed by the browser with no cancel asked, as a second Escape or a phone's second Back in a row
  // may do; the page's own closing takes the dialog off it.
  const handleClose = ({ currentTarget: dialog }: SyntheticEvent<HTMLDialogElement>) => {
    if (dialog.open) return;
    if (onClosed) onClosed(dialog);
    else if (dialog.isConnected) onDismiss?.();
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
        // Opened from the toolbar, whose bar lets presses through to the map.
        'pointer-events-auto overflow-y-auto overscroll-contain bg-para-surface-default font-sn-pro text-para-text-primary shadow-large outline-none',
        isDimmed ? 'backdrop:bg-para-surface-scrim/50' : 'backdrop:bg-transparent',
        PLACE[place],
        isArriving && (place === 'question' ? CARD_ARRIVAL : SHEET_ARRIVAL),
        isArriving && isDimmed && DIM_ARRIVAL,
      )}
    >
      {place !== 'question' && (
        <span
          aria-hidden
          className="mx-auto mb-4 block h-1 w-10 shrink-0 rounded-full bg-para-border-strong sm:hidden"
        />
      )}
      {children}
    </dialog>
  );
}
