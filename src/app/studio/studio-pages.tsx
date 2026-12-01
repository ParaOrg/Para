import { Suspense, type ReactNode } from 'react';

import { OsmRoutesPage, useStudioView } from '@/features/studio';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';

interface StudioPagesProps {
  /** The workshop: the map and its tools. */
  children: ReactNode;
}

/** The line under the error screen's heading: a stand-in until the owner writes it. */
const PAGE_ERROR_DESCRIPTION = 'Check your signal, then try again.';

/**
 * The studio's pages over its map (`?view=`, studio-view.ts): the OSM routes page, fetched as
 * its own chunk when asked for. The workshop stays mounted under a page, out of sight and out of
 * reach (inert), so its camera, its drawing and its Undo are there when the editor comes back.
 */
export function StudioPages({ children }: StudioPagesProps) {
  const view = useStudioView();
  const isPageOpen = view !== 'map';
  return (
    <>
      <div inert={isPageOpen} className={isPageOpen ? 'invisible contents' : 'contents'}>
        {children}
      </div>
      {view === 'osm-routes' && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-surface">
          <ErrorBoundary fallback={<PageErrorScreen description={PAGE_ERROR_DESCRIPTION} />}>
            <Suspense fallback={null}>
              <OsmRoutesPage />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
    </>
  );
}
