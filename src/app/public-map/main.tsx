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

import { PublicMapWithTabs } from './public-map-with-tabs.tsx';

/**
 * Where to send an auth result that arrived here, or null.
 *
 * A contributor's sign-up email whose link was sent to an address Supabase does not list lands
 * on the Site URL, /, with `type=email_change`: the contributor page takes it out of the address.
 *
 * A password-reset email sent before /studio/ existed still links to /, an
 * invite links to the project's Site URL (/), and Supabase reports a refused
 * link with `error_code` and `error_description` in the address. Only the
 * studio can finish either, so the query and fragment go there untouched.
 * This page never reads the token itself: it has no Supabase client.
 *
 * Deliberately narrow. A bare `code=` or `error=` could mean anything — a
 * share link carrying a route code, one day — and the studio's client uses
 * the implicit flow, which never sends `code`.
 */
function addressForAuthResult(): string | null {
  const { pathname, search, hash } = window.location;
  // Never forward the studio to itself, should this page ever be served there.
  if (pathname.startsWith('/studio')) return null;
  const carriesAuth = (p: URLSearchParams) =>
    p.get('type') === 'recovery' ||
    p.get('type') === 'invite' ||
    p.has('error_code') ||
    p.has('error_description');
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const isEmailChange = (p: URLSearchParams) => p.get('type') === 'email_change';
  if (isEmailChange(query) || isEmailChange(fragment)) return `/contribute/${search}${hash}`;
  return carriesAuth(query) || carriesAuth(fragment) ? `/studio/${search}${hash}` : null;
}

/** The line under the error screen's heading: a stand-in until the owner writes it. */
const PAGE_ERROR_DESCRIPTION = 'Check your signal, then tap Try again.';

/** The error screen in the map's place: the page's map loader, drawn over #root, goes too. */
function PageError() {
  useEffect(() => {
    pageLoader()?.remove();
  }, []);
  return <PageErrorScreen description={PAGE_ERROR_DESCRIPTION} />;
}

const forwardTo = addressForAuthResult();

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
