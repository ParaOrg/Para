import { useMemo } from 'react';

import type { Ring } from '@/features/routes/geo/ring';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { placeBoxOf } from '../data/hotspot-save-input';
import { linksThrough } from '../data/hotspots-geometry';

interface UseHintuanLinksOptions {
  /** The box as drawn. */
  ring: Ring;
  /** The directions it may be linked to, read in full. */
  lines: DirectionRow[];
  /** Its station line, as the panel has it. */
  station: string | null;
  /** The box's id, null for a new one. */
  hotspotId: string | null;
  /** Its names as typed: they decide its place, which the beside rule asks about. */
  name: string;
  informal: string;
  /** Every saved hotspot. */
  hotspots: readonly HotspotRow[];
}

/**
 * The directions a hintuan drawn as `ring` is linked to, exactly as its save
 * will write them (hotspotLinks): those whose line passes it, and the road
 * directions it stands beside (ADR 0013).
 */
export function useHintuanLinks({
  ring,
  lines,
  station,
  hotspotId,
  name,
  informal,
  hotspots,
}: UseHintuanLinksOptions) {
  return useMemo(
    () =>
      linksThrough(ring, lines, station, {
        box: placeBoxOf({ hotspotId, name, informal }),
        hotspots,
      }),
    [ring, lines, station, hotspotId, name, informal, hotspots],
  );
}
