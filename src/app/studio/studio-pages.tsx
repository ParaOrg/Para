import { Suspense, useEffect, useRef, type ReactNode } from 'react';

import {
  goToStudioAddress,
  mapAddress,
  OsmRoutesPage,
  preloadOsmRoutesPage,
  takeSwitchFocus,
  useStudioView,
} from '@/features/studio';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';
import { cn } from '@/shared/utils/cn';

import { StudioTopBar } from './studio-top-bar';
import { useMapColumn } from './use-map-column';

interface StudioPagesProps {
  /** The workshop: the map and its tools. */
  children: ReactNode;
}

/** The line under the error screen's heading: a stand-in until the owner writes it. */
const PAGE_ERROR_DESCRIPTION = 'Check your signal, then try again.';

/** How long after the studio opens the page's chunk is fetched ahead. */
const PRELOAD_AFTER_MS = 3000;

/** The switch's checked option, where the keyboard goes back to after a move between views. */
const CHECKED_OPTION = '[role="radiogroup"][aria-label="Map"] input:checked';

/**
 * The studio's pages over its map (`?view=`, studio-view.ts): the OSM routes page, fetched ahead
 * as its own chunk. A page is one more option of the map switch: it opens under its own copy of
 * the switch's band, in the map's own column (useMapColumn: beside a drawing's sidebar on a
 * computer), so the switch never moves and moving between the maps and the page reads as
 * changing tabs; OSM routes is checked there. The workshop stays mounted under a page, out of sight
 * and out of reach (inert), so its camera, its drawing and its Undo are there on the way back.
 * When the move came from the switch, the focus stays on the switch in whichever band shows.
 */
export function StudioPages({ children }: StudioPagesProps) {
  const view = useStudioView();
  const isPageOpen = view !== 'map';
  const workshopRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const column = useMapColumn(workshopRef, isPageOpen);

  useEffect(() => {
    // A moment after the studio opens, so its own first load comes first.
    const timer = window.setTimeout(preloadOsmRoutesPage, PRELOAD_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!takeSwitchFocus()) return;
    const shown = isPageOpen ? pageRef.current : workshopRef.current;
    shown?.querySelector<HTMLInputElement>(CHECKED_OPTION)?.focus();
  }, [isPageOpen]);

  return (
    <>
      <div
        ref={workshopRef}
        inert={isPageOpen}
        className={isPageOpen ? 'invisible contents' : 'contents'}
      >
        {children}
      </div>
      {view === 'osm-routes' && (
        <div ref={pageRef} className="fixed inset-0 z-50 bg-bg-surface">
          <div
            style={column ? { left: column.left, width: column.width } : undefined}
            className={cn('absolute inset-y-0 flex flex-col', !column && 'inset-x-0')}
          >
            <StudioTopBar
              value="osm-routes"
              onChange={(map) => goToStudioAddress(mapAddress(map))}
            />
            {/* The page's drawer stands in this box, under the band, beside the scrolling table. */}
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
        </div>
      )}
    </>
  );
}
