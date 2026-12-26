import type { MapLibreMap } from 'maplibre-gl';
import { useState, type ReactNode } from 'react';

import { LayersIcon } from '@/features/routes/map/layers-icon';
import { useFootbridges } from '@/features/routes/map/use-footbridges';
import { OverviewIcon } from '@/shared/ui/map-control-icons';
import { FRAMED_SHARE, slide } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

import { KeyboardShortcutsCard } from './keyboard-shortcuts-card';
import { MapDesignCard } from './map-design-card';
import { useToolCard } from './use-tool-card';
import { ZoomTools } from './zoom-tools';
import { pickBasemap, setLabelsShown, useMapLook } from '../common/map-look';
import { HelpSign } from '../common/map-signs';
import { MAP_TOOL_CARD, MapTool } from '../common/map-tool';
import { STUDIO_BASEMAP_THUMBNAILS } from '../drawing/studio-basemap-thumbnails';
import { STUDIO_BASEMAPS } from '../drawing/studio-basemaps';

interface MapToolsProps {
  map: MapLibreMap | null;
  /** Its 'load' is in and it has not failed: the design and the overview wait for it. */
  isMapLoaded: boolean;
  /** A card's sheet stands along the map's foot, for the tools to ride. */
  isDocked: boolean;
  /** My location (LocateTool), which the page brings from the locator. */
  locate: ReactNode;
  /** The camera onto what is open, or onto everything. */
  onOverview: () => void;
}

/**
 * The map's own tools, always together (Figma B1, 66:4930): at its bottom right on a computer and
 * a tablet, zoom, my location, the map's design, the overview and help; on a phone at its top
 * right, where no sheet covers them, the three a hand on the map cannot do itself. One card opens
 * from them at a time. They ride an open card's sheet up to its framed height, the sheet covering
 * them above it, and stand over what the page keeps at the foot (`--dock-foot`).
 */
export function MapTools({ map, isMapLoaded, isDocked, locate, onOverview }: MapToolsProps) {
  const { open, rootRef, close, toggle } = useToolCard();
  const look = useMapLook();
  // Off at first, for an editor to turn on when placing a hintuan near a crossing; it marks
  // nothing, changes no draft, and is not kept between visits.
  const [areFootbridgesShown, setAreFootbridgesShown] = useState(false);
  useFootbridges(map, areFootbridgesShown);
  const isReady = !!map && isMapLoaded;

  return (
    <div
      ref={rootRef}
      data-testid="map-tools"
      data-dock-follower
      className={cn(
        'pointer-events-none absolute inset-0 z-[5] transition-[translate] duration-sheet ease-enter in-data-dock-dragging:transition-none motion-reduce:transition-none tools-foot:translate-y-(--tools-foot) tools-foot:@float:translate-none',
        // The phone's sheet covers New and what a card keeps at the foot.
        open && 'z-20',
      )}
      style={{
        '--tools-foot': isDocked ? `max(var(--dock-y, 100%), ${slide(FRAMED_SHARE)})` : '100%',
        '--tools-stand': 'calc(max(var(--dock-foot,0px),var(--map-safe-bottom,0px)) + 1rem)',
      }}
    >
      <div className="absolute top-[calc(0.75rem+var(--message-room,0px)+var(--draw-head-room,0px))] right-[calc(0.75rem+env(safe-area-inset-right))] flex flex-col gap-2 transition-[top] duration-base ease-enter motion-reduce:transition-none sm:top-3 lg:right-[calc(1rem+env(safe-area-inset-right))] tools-foot:top-auto tools-foot:bottom-full tools-foot:mb-(--tools-stand) tools-foot:@float:bottom-0">
        <div className="hidden tools-foot:block">
          <ZoomTools map={map} />
        </div>
        {locate}
        <div className={MAP_TOOL_CARD}>
          <MapTool
            icon={<LayersIcon />}
            label="Map design"
            isOn={open === 'design'}
            disabled={!isReady}
            onClick={() => toggle('design')}
            aria-haspopup="dialog"
            aria-expanded={open === 'design'}
            data-testid="basemap"
          />
        </div>
        <div className={MAP_TOOL_CARD}>
          <MapTool
            icon={<OverviewIcon />}
            label="Overview"
            disabled={!isReady}
            onClick={onOverview}
          />
        </div>
        <div className={cn(MAP_TOOL_CARD, 'hidden tools-foot:flex')}>
          <MapTool
            icon={<HelpSign />}
            label="Help"
            hint="Keyboard shortcuts"
            isOn={open === 'shortcuts'}
            onClick={() => toggle('shortcuts')}
            aria-haspopup="dialog"
            aria-expanded={open === 'shortcuts'}
          />
        </div>
      </div>
      {open === 'design' && map && (
        <MapDesignCard
          basemaps={STUDIO_BASEMAPS}
          thumbnails={STUDIO_BASEMAP_THUMBNAILS}
          selectedId={look.basemap.id}
          onSelect={(basemap) => pickBasemap(map, basemap)}
          areLabelsShown={look.areLabelsShown}
          onLabelsToggle={() => setLabelsShown(map, !look.areLabelsShown)}
          areFootbridgesShown={areFootbridgesShown}
          onFootbridgesToggle={() => setAreFootbridgesShown((areShown) => !areShown)}
          onClose={close}
        />
      )}
      {open === 'shortcuts' && <KeyboardShortcutsCard onClose={close} />}
    </div>
  );
}
