import { useState } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { LocationIcon } from '@/design-system/primitives/location-icon';
import type { LocatorNote } from '@/features/locator';
import type { LoadProblemToast } from '@/features/published-map';
import type { MapLoadState } from '@/features/routes/map/map-load-state';
import { InformationIcon } from '@/shared/ui/route-icons';
import { StandingToasts } from '@/shared/ui/standing-toasts';

/** What the locator last said, and how many times: each says it again (Locator's onNote). */
export interface SaidNote {
  note: LocatorNote;
  saying: number;
}

export interface PageToastsProps {
  locatorNote: SaidNote | null;
  /** A failed load of the published map (loadProblemToast), or null. */
  load: LoadProblemToast | null;
  /**
   * The map's opening (MapView's onLoadStateChange). `drawn-slow`: the routes are drawn, but the
   * map's streets are still loading after the load clock. `failed` and `offline`: the map's loader
   * shows the failure with its own Try again, so the failed load's toast waits.
   */
  mapLoad: MapLoadState;
}

/**
 * The slow map's words: offline, the loader's own offline heading; else the design's whole line
 * where the screen is wide enough, cut to fit a phone's compact toast, which never wraps.
 */
function slowMapTitle(): string {
  if (!navigator.onLine) return 'You’re offline';
  return window.matchMedia('(min-width: 40rem)').matches
    ? 'Still loading the map — your connection seems slow'
    : 'Still loading — slow connection';
}

/**
 * What went wrong on the public map, as toasts at the top: the locator's note, with the location
 * drawing, a failed load of the published map, with the warning one, and a map still loading its
 * streets well after its routes were drawn, a compact info toast that goes by itself and is taken
 * back when the map has loaded. Never a failure: the map works. Its own chunk with its
 * drawings, fetched the first time the page has something to say.
 */
export function PageToasts({ locatorNote, load, mapLoad }: PageToastsProps) {
  const isMapSlow = mapLoad === 'drawn-slow';
  const isMapFailed = mapLoad === 'failed' || mapLoad === 'offline';
  // Chosen as the slow toast first shows and kept for its life: a turned screen or a dropped
  // connection never swaps its words under the reader, nor shows it again.
  const [slowTitle, setSlowTitle] = useState<string | null>(null);
  if (isMapSlow && slowTitle === null) setSlowTitle(slowMapTitle());

  const heardNote = locatorNote?.note.isHushed ? null : locatorNote;
  const toasts = [
    heardNote && {
      id: heardNote.note.id,
      saying: heardNote.saying,
      content: {
        kind: 'problem' as const,
        icon: <LocationIcon />,
        title: heardNote.note.title,
        body: heardNote.note.body,
      },
    },
    load && !isMapFailed
      ? {
          id: load.id,
          saying: load.saying,
          content: {
            kind: 'problem' as const,
            icon: <AlertCircleIcon />,
            title: load.title,
            body: load.body,
            action: load.action,
          },
        }
      : null,
    isMapSlow && slowTitle !== null
      ? {
          id: 'map-slow',
          saying: 0,
          content: {
            kind: 'info' as const,
            size: 'compact' as const,
            icon: <InformationIcon />,
            title: slowTitle,
          },
        }
      : null,
  ].filter((toast) => toast !== null);
  return <StandingToasts toasts={toasts} />;
}
