import { Suspense, type RefObject } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import { leaveWhatsNew, whatsNewOpener } from './whats-new-address';
import { WhatsNewPage } from './whats-new-page';

// Until the versions' code is in, what the page says as the notes' own wait does (WhatsNewBody):
// spelled here, as that is in the chunk still to come.
const LOADING = (
  <p role="status" className="text-sm/5 text-text-tertiary">
    Loading what’s new…
  </p>
);

// The versions, their reader and their schema, fetched as the page first opens: the opening page
// does not carry them. Precached, so they come offline too; a fetch that fails all the same is
// asked for again (retryingLazy), the title bar, its Back and the loading line in place meanwhile.
const WhatsNewVersions = retryingLazy(
  () =>
    retryingImport(() => import('./whats-new-versions'))().then(
      (module) => module.WhatsNewVersions,
    ),
  LOADING,
);

interface WhatsNewLayerProps {
  /** The page's address is the one shown (useIsWhatsNewOpen). */
  isOpen: boolean;
  /** The map's title: the focus goes there as the page closes when a link, not a tap, opened it. */
  fallbackOpener: RefObject<HTMLElement | null>;
}

/** The changelog page over the public map while its address is shown; nothing otherwise. */
export function WhatsNewLayer({ isOpen, fallbackOpener }: WhatsNewLayerProps) {
  if (!isOpen) return null;
  return (
    <WhatsNewPage onBack={leaveWhatsNew} opener={whatsNewOpener()} fallbackOpener={fallbackOpener}>
      <Suspense fallback={LOADING}>
        <WhatsNewVersions />
      </Suspense>
    </WhatsNewPage>
  );
}
