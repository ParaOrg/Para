import { useId, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';

import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

import { CardTitle, SheetHandle } from '../common/card-title';

interface NewSheetProps {
  onClose: () => void;
  children: ReactNode;
}

/**
 * New's choices on a phone (Figma 66:5860): a sheet over the page's foot, the whole page dimmed
 * behind it. A press beside it closes it, as ✕ and Escape do.
 */
export function NewSheet({ onClose, children }: NewSheetProps) {
  const titleId = useId();
  const dialogRef = useModalDialog();
  // Closing is the page's to decide: it takes the sheet away.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };
  // The dialog's own box is its padding, inside the sheet, and the dimmed page around it.
  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.clientY < event.currentTarget.getBoundingClientRect().top) onClose();
  };
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the press beside it only; the keyboard has Escape and the ✕
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleClick}
      className="mx-0 mt-auto mb-0 max-h-[calc(100dvh-1.5rem)] w-full max-w-none translate-y-0 overflow-y-auto overscroll-contain rounded-t-3xl bg-para-surface-raised px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] font-sn-pro text-para-text-primary shadow-large transition-[translate] duration-gentle ease-enter backdrop:bg-para-surface-scrim/45 motion-reduce:transition-none starting:translate-y-full"
    >
      <div className="flex flex-col gap-4">
        <SheetHandle />
        <CardTitle id={titleId} title="New" onClose={onClose} />
        {children}
      </div>
    </dialog>
  );
}
