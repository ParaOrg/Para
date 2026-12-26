import { Suspense, useEffect, useRef, type ReactNode } from 'react';

import { OsmRoutesPage, preloadOsmRoutesPage, useStudioView } from '@/features/studio';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';
import { cn } from '@/shared/utils/cn';

import { focusStudioView, isFocusKept } from './focus-studio-view';
import { MapBandContext } from './map-band-context';
import { UNDER_STUDIO_BAR } from './studio-bar-size';

interface StudioPagesProps {
  /** The workshop: the Studio bar, the map and its tools. */
  children: ReactNode;
}

/** The line under the error screen's heading: a stand-in until the owner writes it. */
const PAGE_ERROR_DESCRIPTION = 'Check your signal, then try again.';

/** How long after the studio opens the page's chunk is fetched ahead. */
const PRELOAD_AFTER_MS = 3000;

/**
 * The studio's pages over its map (`?view=`, studio-view.ts): the OSM routes page, fetched ahead
 * as its own chunk. A page is one more option of the Studio bar's switch, with OSM routes checked
 * there. It stands under the bar, which stays where it is, so moving between the maps and the page
 * reads as changing tabs; the page itself takes the whole width. The workshop's map stays mounted
 * under a page, out of sight and out of reach (inert, workshop.tsx), so its camera, its drawing
 * and its Undo are there on the way back. A move between the map and a page puts the focus on the
 * bar's control that shows the current view (the checked radio on a computer, the views menu on a
 * phone), unless it is already on a control of the bar that shows, on the page, or in an open
 * dialog (isFocusKept). A reload is left alone.
 */
export function StudioPages({ children }: StudioPagesProps) {
  const view = useStudioView();
  const isPageOpen = view !== 'map';
  const barRef = useRef<HTMLElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const wasPageOpen = useRef(isPageOpen);

  useEffect(() => {
    // A moment after the studio opens, so its own first load comes first.
    const timer = window.setTimeout(preloadOsmRoutesPage, PRELOAD_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (wasPageOpen.current === isPageOpen) return;
    wasPageOpen.current = isPageOpen;
    // A moment later: the workshop hears of the move by itself, and until it has drawn again its
    // drawing's card is still out of reach.
    const timer = window.setTimeout(() => {
      if (!isFocusKept(document.activeElement, barRef.current, pageRef.current))
        focusStudioView(barRef.current);
    });
    return () => window.clearTimeout(timer);
  }, [isPageOpen]);

  return (
    <>
      <MapBandContext value={barRef}>{children}</MapBandContext>
      {view === 'osm-routes' && (
        <div
          ref={pageRef}
          className={cn(
            'fixed inset-x-0 bottom-0 z-20 flex flex-col bg-bg-surface',
            UNDER_STUDIO_BAR,
          )}
        >
          {/* The page's drawer stands in this box, beside the scrolling table. */}
          <div className="relative min-h-0 flex-1">
            <div className="h-full overflow-y-auto">
              <ErrorBoundary fallback={<PageErrorScreen description={PAGE_ERROR_DESCRIPTION} />}>
                <Suspense fallback={null}>
                  <OsmRoutesPage />
                </Suspense>
              </ErrorBoundary>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
