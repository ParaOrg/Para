import type { Bounded } from '@/features/routes/model/bound-rule';
import {
  hotspotRing,
  type Hotspot,
  type HotspotLink,
  type HotspotRow,
} from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';
import type { DirectionRow } from '@/features/routes/model/routes';

import { linksThrough } from './hotspots-geometry';

/*
 * What publishing one box does to the links of the others of its place (ADR
 * 0021). A direction that skips a bounded box no longer passes its place, so
 * another box of it, beside the line, may become its stop, and may stop being
 * one when the bound goes. Pure: place-publish.ts reads and writes.
 */

/** A box just published, and its names and bound as they were; null for one not on the map before. */
export interface PublishedBox {
  id: string;
  before: (Pick<Hotspot, 'name' | 'informal'> & Bounded) | null;
}

/**
 * The hintuans whose links the publish may change: those of the box's place,
 * and of the place it left when its name changed. None where no box says its
 * bound, or did: nothing is then written but the box itself. A terminal's are
 * an editor's ticks and the ikots through it, which no other box changes. The
 * published box is among them, for a draft worked out before another box of
 * the place was published.
 */
export function hintuansToCheck(
  { id, before }: PublishedBox,
  hotspots: readonly HotspotRow[],
): HotspotRow[] {
  const now = hotspots.find((h) => h.id === id);
  const places = new Set([before, now].flatMap((box) => (box ? [placeKey(box)] : [])));
  const boxes = hotspots.filter((h) => places.has(placeKey(h)));
  if (!before?.bound && !boxes.some((h) => h.bound)) return [];
  return boxes.filter((h) => h.kind === 'hintuan' && h.area);
}

/** A hintuan whose saved links are not what the rule gives, and every link it should have. */
export interface OwedLinks {
  hotspot: HotspotRow;
  links: { directionId: string; sequence: number }[];
}

/**
 * Of these hintuans, the ones the rule (linksThrough) links to other
 * directions than are saved, all judged with every box's bound as `hotspots`
 * has it, so the answer is the same whichever box was published first.
 * `directions` are every one on the map, those near read in full; a link to
 * any other, a route taken down, is not judged, and kept.
 */
export function owedLinks(
  hintuans: readonly HotspotRow[],
  hotspots: readonly HotspotRow[],
  directions: DirectionRow[],
  saved: readonly HotspotLink[],
): OwedLinks[] {
  const known = new Set(directions.map((v) => v.id));
  return hintuans.flatMap((hotspot) => {
    const had = saved.filter((l) => l.hotspotId === hotspot.id);
    const judged = new Set(had.map((l) => l.directionId).filter((id) => known.has(id)));
    const fresh = linksThrough(
      hotspotRing(hotspot),
      directions,
      hotspot.line ?? null,
      { box: hotspot, hotspots },
      hotspot.bound,
    );
    if (fresh.length === judged.size && fresh.every((l) => judged.has(l.directionId))) return [];
    const kept = had
      .filter((l) => !known.has(l.directionId))
      .map(({ directionId, sequence }) => ({ directionId, sequence }));
    return [{ hotspot, links: [...fresh, ...kept] }];
  });
}
