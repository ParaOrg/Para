import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';

import paraLogo from './para-logo.svg';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';

interface NotEditorProps {
  /** Back to the studio's sign-in. */
  onSignInAgain: () => void;
}

/**
 * Over the studio when an account that is not on the editor list signed in
 * (Figma 63:426): it has already been signed out of the studio, and is pointed
 * to the contributor page, where it stays signed in. It opens on its heading,
 * so a screen reader starts there: the notice replaces what the person was
 * looking at. Escape signs in again.
 */
export function NotEditor({ onSignInAgain }: NotEditorProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const textId = useId();

  return (
    <StudioDialog
      labelledBy={headingId}
      describedBy={textId}
      onDismiss={onSignInAgain}
      isDimmed={false}
      startsAtRef={headingRef}
    >
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="flex flex-col gap-3">
          <img src={paraLogo} alt="" className="h-10 w-auto self-start" />
          <DialogTitle
            id={headingId}
            ref={headingRef}
            title="This account isn't an editor"
            detail="Para Studio is for the people who draw the routes. You signed in with a contributor account, so you can't make changes here."
            detailId={textId}
          />
        </div>
        <div className="flex flex-col gap-2">
          <ButtonLink variant="primary" href="/contribute/" label="Open the contributor page" />
          <Button
            variant="secondary"
            label="Sign in with another account"
            onClick={onSignInAgain}
          />
        </div>
      </div>
    </StudioDialog>
  );
}
