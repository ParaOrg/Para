import { useCallback, useId, useRef } from 'react';

import { useHostDrawing } from '@/features/routes/map/basemap-host-drawing';
import type { MapCredit } from '@/features/routes/map/map-attribution';
import type { MapCredits } from '@/features/routes/map/use-map-credits';
import { basemapHost } from '@/shared/config/env';

import { mapSources } from './map-sources';
import { useBesideButton } from './use-beside-button';
import { usePressOutside } from './use-press-outside';
import { DialogTitle } from '../common/dialog-title';
import { useMapLook } from '../common/map-look';
import { StudioDialog } from '../common/studio-dialog';
import { StudioIcon } from '../common/studio-icon';

interface MapSourcesWindowProps {
  credits: MapCredits;
}

/**
 * Map data sources (Figma 63:1494): who the map comes from, a link each, in a panel over the ⓘ that
 * opens it, or a sheet on a phone. The map stays in sight, undimmed: a press on it, ✕ and Escape
 * close it, and the focus goes back to the ⓘ.
 */
export function MapSourcesWindow({ credits }: MapSourcesWindowProps) {
  const headingId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const host = useHostDrawing(basemapHost);
  const { basemap } = useMapLook();
  const { buttonRef, close, handleGone } = credits;
  // Nothing slides away here: once the focus is back on the ⓘ, the window is gone.
  const handleClose = useCallback(() => {
    close();
    handleGone();
  }, [close, handleGone]);
  useBesideButton(contentRef, buttonRef);
  usePressOutside(contentRef, handleClose);

  return (
    <StudioDialog labelledBy={headingId} onDismiss={handleClose} place="beside" isDimmed={false}>
      <div ref={contentRef} className="flex flex-col gap-4">
        <DialogTitle id={headingId} title="Map data sources" onClose={handleClose} />
        <ul className="flex flex-col gap-3">
          {mapSources(host, basemap.id).map((source) => (
            <li key={source.href}>
              <SourceLink source={source} />
            </li>
          ))}
        </ul>
      </div>
    </StudioDialog>
  );
}

interface SourceLinkProps {
  source: MapCredit;
}

/** One source, the whole row its link, in a new tab. */
function SourceLink({ source }: SourceLinkProps) {
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      className="group flex items-center gap-3 rounded-md"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base/6 font-medium text-para-text-primary group-hover:underline">
          {source.title}
        </span>
        {source.description && (
          <span className="text-sm/5 text-para-text-secondary">{source.description}</span>
        )}
      </span>
      <span className="size-4 shrink-0 text-para-icon-secondary">
        <StudioIcon sign="elsewhere" />
      </span>
    </a>
  );
}
