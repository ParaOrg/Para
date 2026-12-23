import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { CONTRIBUTION_LIMIT } from '../data/contributions-read';

interface ContributorsPanelBodyProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenPlayground: () => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  count: number;
  isCut: boolean;
  days: number;
  children: ReactNode;
}

/** The Contributors panel under its header: sign in, reading, failed, none, or the uploads. */
export function ContributorsPanelBody({
  isSignedIn,
  onSignIn,
  onOpenPlayground,
  isLoading,
  error,
  onRetry,
  count,
  isCut,
  days,
  children,
}: ContributorsPanelBodyProps) {
  const body = 'flex flex-col gap-3 p-4 text-sm text-content-secondary';
  if (!isSignedIn) {
    return (
      <div className={body}>
        <p>Uploads are private: sign in as an editor to see them.</p>
        <Button variant="primary" label="Sign in" onClick={onSignIn} />
        <Button variant="secondary" label="Back to the Playground" onClick={onOpenPlayground} />
      </div>
    );
  }
  if (isLoading)
    return (
      <p className={body} aria-live="polite">
        Reading uploads…
      </p>
    );
  if (error) {
    return (
      <div className={body} role="alert">
        <p>The uploads could not be read. {error}</p>
        <Button variant="secondary" label="Try again" onClick={onRetry} />
      </div>
    );
  }
  if (count === 0) {
    return (
      <p className={body}>
        No uploads in the last {days} days. Only editors see uploads; a phone's own are not shown
        here until it has sent them.
      </p>
    );
  }
  return (
    <>
      <p className="px-4 pt-3 text-xs text-content-quaternary" aria-live="polite">
        {isCut
          ? `The newest ${CONTRIBUTION_LIMIT} uploads of the last ${days} days. Choose a shorter period to see the rest.`
          : `${count} ${count === 1 ? 'upload' : 'uploads'} in the last ${days} days, newest first.`}
      </p>
      {children}
    </>
  );
}
