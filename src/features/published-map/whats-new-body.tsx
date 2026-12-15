import { Button } from '@/design-system/primitives/button';

import { changelogVersions } from './changelog-versions';
import { ReleaseVersion } from './release-version';
import type { WhatsNewState } from './whats-new-store';

interface WhatsNewBodyProps {
  /** The releases' notes as the page has them: on their way, read, or failed. */
  state: WhatsNewState;
  /** The newest date this build shipped with: its release is marked as the commuter's own. */
  yourDate: string;
  /** Try again, after the notes failed to come. */
  onTryAgain: () => void;
}

const NOTE = 'text-sm/5 text-text-tertiary';

/**
 * What the changelog page lists under its title (Figma "Proposal: Update dialog", 5097:3310):
 * every version newest first, or, until there are some, what is happening instead. The notes on
 * their way, a read that failed with a way to try again, and a file with nothing in it yet each
 * say so.
 */
export function WhatsNewBody({ state, yourDate, onTryAgain }: WhatsNewBodyProps) {
  if (state.status === 'loading') {
    return (
      <p role="status" className={NOTE}>
        Loading what’s new…
      </p>
    );
  }
  if (state.status === 'failed') {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className={NOTE}>
          What’s new couldn’t be loaded. Check your connection, then try again.
        </p>
        <Button variant="secondary" size="small" label="Try again" onClick={onTryAgain} />
      </div>
    );
  }
  const versions = changelogVersions(state.releases, yourDate);
  if (versions.length === 0) {
    return <p className={NOTE}>Nothing here yet. What changes in Para will be listed here.</p>;
  }
  return (
    <>
      <p className={NOTE}>Every version of Para, newest first.</p>
      {versions.map((version) => (
        <ReleaseVersion key={version.notes.date} version={version} />
      ))}
    </>
  );
}
