import { useEffect, useState } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import { retryingImport } from '@/shared/utils/retrying-import';

// Apart from the Save form, which must open with none of the map's code fetched.
const loadSource = retryingImport(() => import('../map/published-source'));

/** The published hotspots, or null while they are being read. */
export type HotspotsRead = readonly Hotspot[] | null;

/**
 * The published hotspots, for naming the places of a ride. Read in an effect, as every read of the
 * published map is on the pages that carry no query client for it (.claude/CLAUDE.md, Hooks and
 * effects). Unread (offline before the map was kept), there are none: no place has a name.
 */
export function useHotspotsRead(): HotspotsRead {
  const [read, setRead] = useState<HotspotsRead>(null);
  useEffect(() => {
    let isLeft = false;
    void loadSource()
      .then((source) => source.readPublishedIndex())
      .then(
        ({ hotspots }) => {
          if (!isLeft) setRead(hotspots);
        },
        (error: unknown) => {
          console.warn('The published hotspots could not be read; places go unnamed.', error);
          if (!isLeft) setRead([]);
        },
      );
    return () => {
      isLeft = true;
    };
  }, []);
  return read;
}
