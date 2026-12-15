import { Suspense } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import { leaveWhatsNew, whatsNewOpener } from './whats-new-address';
import { WhatsNewPage } from './whats-new-page';

// The versions, their reader and their schema, fetched as the page first opens: the opening page
// does not carry them. Precached, so they come offline too; a fetch that fails all the same is
// asked for again (retryingLazy), the title bar and its Back in place meanwhile.
const WhatsNewVersions = retryingLazy(() =>
  retryingImport(() => import('./whats-new-versions'))().then((module) => module.WhatsNewVersions),
);

interface WhatsNewLayerProps {
  /** The page's address is the one shown (useIsWhatsNewOpen). */
  isOpen: boolean;
}

/** The changelog page over the public map while its address is shown; nothing otherwise. */
export function WhatsNewLayer({ isOpen }: WhatsNewLayerProps) {
  if (!isOpen) return null;
  return (
    <WhatsNewPage onBack={leaveWhatsNew} opener={whatsNewOpener()}>
      <Suspense fallback={null}>
        <WhatsNewVersions />
      </Suspense>
    </WhatsNewPage>
  );
}
