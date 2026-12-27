import { WhatsNewBody } from './whats-new-body';
import { readWhatsNewAgain, useWhatsNew } from './whats-new-store';

/**
 * The changelog page's versions as the notes' store has them: read the first time the page or the
 * update card asks, from the same file. Fetched with the page, in the chunk the update card's
 * notes share (vite.config.ts, `whats-new`).
 */
export function WhatsNewVersions() {
  return (
    <WhatsNewBody
      state={useWhatsNew()}
      yourRelease={__PARA_NOTES_RELEASE__}
      onTryAgain={readWhatsNewAgain}
    />
  );
}
