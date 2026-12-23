import { useMemo } from 'react';

import type { Ring } from '@/features/routes/geo/ring';
import type { Bounded } from '@/features/routes/model/bound-rule';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { groupBySignboard, type SignboardGroup } from './hotspot-checks';
import { placeBoxOf } from '../data/hotspot-save-input';
import { besideOnly, linksThrough } from '../data/hotspots-geometry';

interface UseHintuanLinksOptions {
  /** The box as drawn. */
  ring: Ring;
  /** The directions it may be linked to, read in full. */
  lines: DirectionRow[];
  /** Its station line, as the panel has it. */
  station: string | null;
  /** The one way it serves, as the save will keep it; none serves every way. */
  bound?: Bounded['bound'];
  /** The box's id, null for a new one. */
  hotspotId: string | null;
  /** Its names as typed: they decide its place, which the beside rule asks about. */
  name: string;
  informal: string;
  /** Every saved hotspot. */
  hotspots: readonly HotspotRow[];
}

/** The directions a hintuan is linked to, under their routes, and those of them that only run beside it. */
interface HintuanLinks {
  groups: SignboardGroup<DirectionRow>[];
  besideIds: ReadonlySet<string>;
}

/**
 * The directions a hintuan drawn as `ring` is linked to, exactly as its save
 * will write them (hotspotLinks): those whose line passes it, and the road
 * directions it stands beside (ADR 0013), which the panel marks.
 */
export function useHintuanLinks({
  ring,
  lines,
  station,
  bound,
  hotspotId,
  name,
  informal,
  hotspots,
}: UseHintuanLinksOptions): HintuanLinks {
  return useMemo(() => {
    const box = placeBoxOf({ hotspotId, name, informal });
    const through = linksThrough(ring, lines, station, { box, hotspots }, bound);
    const ids = new Set(through.map((l) => l.directionId));
    return {
      groups: groupBySignboard(lines.filter((v) => ids.has(v.id))),
      besideIds: besideOnly(ring, through, lines),
    };
  }, [ring, lines, station, bound, hotspotId, name, informal, hotspots]);
}
