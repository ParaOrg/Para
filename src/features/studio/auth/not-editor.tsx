import { useEffect, useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';

interface NotEditorProps {
  /** Back to the studio's sign-in. */
  onSignInAgain: () => void;
}

/**
 * Over the studio when an account that is not on the editor list signed in:
 * it has already been signed out of the studio, and is pointed to the
 * contributor page, where it stays signed in. The sign-in panel's look, as a
 * modal dialog: the page behind is inert, and Escape signs in again.
 */
export function NotEditor({ onSignInAgain }: NotEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const textId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // The notice replaces what the person was looking at: a screen reader starts at its heading.
    headingRef.current?.focus();
    return () => dialog.close();
  }, []);

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onSignInAgain();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      aria-describedby={textId}
      onCancel={handleCancel}
      className="m-auto w-[calc(100%-3rem)] max-w-112 rounded-2xl bg-para-surface-raised p-6 font-sn-pro shadow-large backdrop:bg-para-surface-scrim/45"
    >
      <h2
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="text-xl/7 font-bold text-para-text-primary outline-none"
      >
        This account isn&apos;t an editor
      </h2>
      <p id={textId} className="mt-1 text-base font-medium text-para-text-secondary">
        Para Studio is for the people who draw the routes. You signed in with a contributor account,
        so you can&apos;t make changes here.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <ButtonLink variant="primary" href="/contribute/" label="Open the contributor page" />
        <Button variant="secondary" label="Sign in with another account" onClick={onSignInAgain} />
      </div>
    </dialog>
  );
}
