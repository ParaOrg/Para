import { useId, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';

import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

interface AskDialogProps {
  title: string;
  /** What each answer means for what is there now. */
  detail?: string;
  testId: string;
  /** Escape, and a phone's Back: the answer that changes nothing. */
  onEscape: () => void;
  /** The answers, one under the other. The first takes the focus. */
  children: ReactNode;
}

/** A question over the whole page: its title, its detail and its answers (Figma 5448:7252). */
export function AskDialog({ title, detail, testId, onEscape, children }: AskDialogProps) {
  const dialogRef = useModalDialog();
  const titleId = useId();
  const detailId = useId();

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onEscape();
  };
  // Closed by the browser with no cancel asked, as a phone's second Back in a row may do.
  const handleClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (!event.currentTarget.open) onEscape();
  };
  // The browser answers Escape with `cancel`. The key goes no further, so that a card behind,
  // which closes on Escape too, stays open.
  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') event.stopPropagation();
  };

  return (
    <dialog
      ref={dialogRef}
      // A press on its words keeps the focus in it: a list it was asked from closes on losing focus.
      tabIndex={-1}
      data-testid={testId}
      aria-labelledby={titleId}
      aria-describedby={detail ? detailId : undefined}
      onCancel={handleCancel}
      onClose={handleClose}
      onKeyDown={handleKeyDown}
      className="pointer-events-auto m-auto w-[calc(100%-2rem)] max-w-112 rounded-2xl bg-bg-surface p-6 font-sn-pro shadow-large outline-none backdrop:bg-para-surface-scrim/45"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-xl/7 font-bold text-text-primary">
            {title}
          </h2>
          {detail && (
            <p id={detailId} className="text-base-lower text-text-secondary">
              {detail}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 *:w-full">{children}</div>
      </div>
    </dialog>
  );
}
