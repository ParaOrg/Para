import { basemapHost } from '@/shared/config/env';

import { useHostDrawing } from './basemap-host-drawing';
import { dataSourceCredits } from './data-source-credits';
import { MapDataSourceSheet, type SheetChildren } from './map-data-source-sheet';
import type { MapCredits } from './use-map-credits';

interface MapDataSourceViewProps {
  /**
   * The ⓘ's sheet state, taken whole so the page's shared code hands it on in one prop: `close`
   * as the sheet starts down (focus back to the opener), `handleGone` once it has gone (unmount it).
   */
  credits: Pick<MapCredits, 'close' | 'handleGone'>;
  /** What the sheet holds above the credits, given its close. */
  children?: SheetChildren;
}

/**
 * The Map Data Source sheet with the map's credits, Overture's among them: the host that draws the
 * basemap decides the tiles' line, this build's unless the map fell back to OpenFreeMap.
 */
export function MapDataSourceView({ credits, children }: MapDataSourceViewProps) {
  const host = useHostDrawing(basemapHost);
  return (
    <MapDataSourceSheet
      credits={dataSourceCredits(host)}
      onClose={credits.close}
      onClosed={credits.handleGone}
    >
      {children}
    </MapDataSourceSheet>
  );
}
