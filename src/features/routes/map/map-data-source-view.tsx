import { basemapHost } from '@/shared/config/env';

import { useHostDrawing } from './basemap-host-drawing';
import { dataSourceCredits } from './data-source-credits';
import { MapDataSourceSheet, type SheetChildren } from './map-data-source-sheet';

interface MapDataSourceViewProps {
  /** As the sheet starts down: focus back to the opener. */
  onClose: () => void;
  /** Once the sheet has gone: unmount it. */
  onClosed: () => void;
  /** What the sheet holds above the credits, given its close. */
  children?: SheetChildren;
}

/**
 * The Map Data Source sheet with the map's credits, Overture's among them: the host that draws the
 * basemap decides the tiles' line, this build's unless the map fell back to OpenFreeMap.
 */
export function MapDataSourceView({ onClose, onClosed, children }: MapDataSourceViewProps) {
  const host = useHostDrawing(basemapHost);
  return (
    <MapDataSourceSheet credits={dataSourceCredits(host)} onClose={onClose} onClosed={onClosed}>
      {children}
    </MapDataSourceSheet>
  );
}
