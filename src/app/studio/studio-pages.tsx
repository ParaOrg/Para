import { Suspense, useEffect, useRef, type ReactNode } from 'react';

import {
  goToStudioAddress,
  mapAddress,
  OsmRoutesPage,
  preloadOsmRoutesPage,
  useStudioView,
} from '@/features/studio';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { PageErrorScreen } from '@/shared/ui/page-error-screen';

import { MapBandContext } from './map-band-context';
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

/**
 * The studio's pages over its map (`?view=`, studio-view.ts): the OSM routes page, fetched ahead
 * as its own chunk. A page is one more option of the map switch, with OSM routes checked there.
 * Its copy of the switch's band stands exactly where the map's band does (useMapColumn: beside a
 * drawing's sidebar on a computer), so the switch never moves and moving between the maps and the
 * page reads as changing tabs; the page itself takes the whole width under it. The workshop stays
 * mounted under a page, out of sight and out of reach (inert), so its camera, its drawing and its
 * Undo are there on the way back. When a move between the map and a page leaves the focus
 * nowhere (on the body, or in the band that went inert), it goes to the switch in the band that
 * shows; a reload, or a focus still somewhere, is left alone.
 */
export function StudioPages({ children }: StudioPagesProps) {
  const view = useStudioView();
  const isPageOpen = view !== 'map';
  const mapBandRef = useRef<HTMLDivElement>(null);
  const pageBandRef = useRef<HTMLDivElement>(null);
  const column = useMapColumn(mapBandRef, isPageOpen);
  const wasPageOpen = useRef(isPageOpen);

  useEffect(() => {
    // A moment after the studio opens, so its own first load comes first.
    const timer = window.setTimeout(preloadOsmRoutesPage, PRELOAD_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (wasPageOpen.current === isPageOpen) return;
    wasPageOpen.current = isPageOpen;
    const active = document.activeElement;
    const isFocusLost = !active || active === document.body || active.closest('[inert]') !== null;
    if (!isFocusLost) return;
    const band = isPageOpen ? pageBandRef.current : mapBandRef.current;
    band?.querySelector<HTMLInputElement>('input:checked')?.focus();
  }, [isPageOpen]);

  return (
    <>
      <div inert={isPageOpen} className={isPageOpen ? 'invisible contents' : 'contents'}>
        <MapBandContext value={mapBandRef}>{children}</MapBandContext>
      </div>
      {view === 'osm-routes' && (
        <div className="fixed inset-0 z-50 flex flex-col bg-bg-surface">
          <div className="flex shrink-0">
            <div
              style={column ? { marginLeft: column.left, width: column.width } : undefined}
              className={column ? 'shrink-0' : 'min-w-0 flex-1'}
            >
              <StudioTopBar
                bandRef={pageBandRef}
                value="osm-routes"
                onChange={(option) => {
                  if (option !== 'osm-routes') goToStudioAddress(mapAddress(option));
                }}
              />
            </div>
          </div>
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
      )}
    </>
  );
}
