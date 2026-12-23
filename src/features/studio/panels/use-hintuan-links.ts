import { useMemo } from 'react';

import type { Bound } from '@/features/routes/geo/box-bound';
import type { Ring } from '@/features/routes/geo/ring';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { groupBySignboard, type SignboardGroup } from './hotspot-checks';
import { boundPreview, type BoundPreview } from '../data/bound-preview';
import { placeBoxOf } from '../data/hotspot-save-input';
import { besideOnly, linksThrough } from '../data/hotspots-geometry';
import { nearOutline } from '../data/near-outline';

interface UseHintuanLinksOptions {
  /** The box as drawn. */
  ring: Ring;
  /** Every direction, those the outline can reach read in full once `areLinesRead`. */
  lines: DirectionRow[];
  areLinesRead: boolean;
  /** Its station line, as the panel has it. */
  station: string | null;
  /** The one way it serves, as the save will keep it; none serves every way. */
  bound: Bound | null;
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
  /** What its bound does (boundPreview); null with none, with no outline yet, and until the lines are read. */
  preview: BoundPreview | null;
}

/**
 * The directions a hintuan drawn as `ring` is linked to, exactly as its save
 * will write them (hotspotLinks): those whose line passes it, and the road
 * directions it stands beside (ADR 0013), which the panel marks.
 */
export function useHintuanLinks({
  ring,
  lines,
  areLinesRead,
  station,
  bound,
  hotspotId,
  name,
  informal,
  hotspots,
}: UseHintuanLinksOptions): HintuanLinks {
  return useMemo(() => {
    const box = placeBoxOf({ hotspotId, name, informal });
    // The rest can't be linked to it; asking them too is most of the work of a corner's drag.
    const near = nearOutline(ring, lines);
    const through = linksThrough(ring, near, station, { box, hotspots }, bound);
    const ids = new Set(through.map((l) => l.directionId));
    const preview = () => {
      if (!bound || !areLinesRead) return null;
      // Its lists follow the panel's order, by route.
      const inOrder = groupBySignboard(near).flatMap((group) => group.directions);
      return boundPreview({ ring, line: station, bound, box, hotspots }, inOrder, ids);
    };
    return {
      groups: groupBySignboard(near.filter((v) => ids.has(v.id))),
      besideIds: besideOnly(ring, through, near),
      preview: preview(),
    };
  }, [ring, lines, areLinesRead, station, bound, hotspotId, name, informal, hotspots]);
}
