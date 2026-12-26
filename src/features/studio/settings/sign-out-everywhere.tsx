import { useId, useState } from 'react';

import { Button } from '@/design-system/primitives/button';

import { AuthNotice } from '../auth/auth-notice';
import { BusyButton } from '../common/busy-button';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';

interface SignOutEverywhereProps {
  /** Ends every session of the account. False when it could not: this one stays. */
  signOut: () => Promise<boolean>;
  onClose: () => void;
}

/**
 * Asks before signing out on every device (Figma 82:1777), and says so when it could not. When it
 * could, Settings leave with the session, and this with them.
 */
export function SignOutEverywhere({ signOut, onClose }: SignOutEverywhereProps) {
  const headingId = useId();
  const detailId = useId();
  const [isBusy, setIsBusy] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const handleSignOut = async () => {
    setIsBusy(true);
    setHasFailed(false);
    const isSignedOut = await signOut();
    setIsBusy(false);
    setHasFailed(!isSignedOut);
  };

  return (
    <StudioDialog
      labelledBy={headingId}
      describedBy={detailId}
      onDismiss={onClose}
      place="question"
    >
      <div className="flex flex-col gap-6">
        <DialogTitle
          id={headingId}
          title="Sign out on all devices?"
          detail="You’ll sign in again on every phone and computer, this one too. Saved routes and drafts stay."
          detailId={detailId}
        />
        {hasFailed && (
          <AuthNotice message="Couldn’t sign out. You’re still signed in. Check your connection, then try again." />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="plain" label="Cancel" onClick={onClose} />
          <BusyButton
            isBusy={isBusy}
            variant="primary"
            label={isBusy ? 'Signing out…' : 'Sign out everywhere'}
            disabled={isBusy}
            onClick={() => void handleSignOut()}
          />
        </div>
      </div>
    </StudioDialog>
  );
}
