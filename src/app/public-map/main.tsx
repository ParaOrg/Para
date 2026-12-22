// First, so what fails while the page's other modules load is heard (error-reports.ts).
import './start-error-reports';

import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import 'maplibre-gl/dist/maplibre-gl.css';
import '@/styles/global.css';
import { listenForInstallOffer, registerServiceWorker } from '@/features/published-map';
import { cacheStorageMapFiles } from '@/features/routes/map/map-file-store';
import { pageLoader } from '@/features/routes/map/page-loader';
import { setMapFileStore } from '@/features/routes/published/fetch-index';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';

import { addressForAuthResult } from './auth-forward';
import { isContributorPageOn } from './contributor-page-hosts';
import { PublicMapWithTabs } from './public-map-with-tabs.tsx';

/** The line under the error screen's heading: a stand-in until the owner writes it. */
const PAGE_ERROR_DESCRIPTION = 'Check your signal, then tap Try again.';

/** The error screen in the map's place: the page's map loader, drawn over #root, goes too. */
function PageError() {
  useEffect(() => {
    pageLoader()?.remove();
  }, []);
  return <PageErrorScreen description={PAGE_ERROR_DESCRIPTION} />;
}

const forwardTo = addressForAuthResult(
  window.location,
  isContributorPageOn(window.location.hostname),
);

if (forwardTo) {
  window.location.replace(forwardTo);
} else {
  // No Supabase client here: commuters read the published map file
  // (src/features/routes/published/map-file.ts) and never talk to the database. That keeps
  // supabase-js out of this page's bundle, which scripts/checks/check-build.mjs proves.
  registerServiceWorker();
  // With no signal, the map file the worker kept from an earlier visit (fetch-index.ts).
  setMapFileStore(cacheStorageMapFiles);
  listenForInstallOffer();
  const root = document.getElementById('root');
  if (!root) throw new Error('index.html has no #root to draw the map into');
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary fallback={<PageError />}>
        <PublicMapWithTabs />
      </ErrorBoundary>
    </StrictMode>,
  );
}
