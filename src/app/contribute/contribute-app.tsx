import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { ContributePage, RecorderHost, takeOpeningLoaderAway } from '@/features/contribute';
import { createQueryClient } from '@/shared/lib/query-client';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';
import { retryingImport } from '@/shared/utils/retrying-import';

/**
 * The recorder is inside the error boundary, so it stops with the page: the points kept so far
 * stay on the phone, and nothing new is recorded until Try again reloads and the ride, back as left
 * open, is resumed. A stand-in until the owner writes it.
 */
const PAGE_ERROR_DESCRIPTION =
  'Recording is paused. What you’ve recorded so far is safe on this phone. Check your signal, then tap Try again to continue.';

const loadLocatorChunk = retryingImport(() => import('./contribute-locator'));
const loadLocator = () => loadLocatorChunk().then((chunk) => chunk.contributeLocator);

/**
 * The contribute page's shell: the feature's page, with the locator on its map, inside the page's
 * error boundary, so a screen that fails shows what happened instead of a blank page.
 */
export function ContributeApp() {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary
        fallback={<PageErrorScreen description={PAGE_ERROR_DESCRIPTION} />}
        onCatch={takeOpeningLoaderAway}
      >
        <RecorderHost>
          <ContributePage loadLocator={loadLocator} />
        </RecorderHost>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
