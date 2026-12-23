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

/** What a box's place, and its part in the place's links, are read from. */
export interface PlaceBox extends Pick<Hotspot, 'id' | 'name' | 'informal' | 'kind'>, Bounded {}

/** A box just published, as it is now and as it was; null for one that had no row. */
export interface PublishedBox {
  now: PlaceBox;
  before: PlaceBox | null;
  /** Whether a bound may have been taken off that `before` does not show: its publish's answer was lost. */
  mayHaveLostBound?: boolean;
}

/** Which boxes' links to work out again, and every box of their place, by id. */
export interface PlaceCheck {
  check: string[];
  place: string[];
}

/**
 * What to look at once a box is published, `others` being the boxes on the
 * map. Where a box of its place says its bound, or this one did: every hintuan
 * of the place, and of the place it left when its name changed. Where none
 * does: the published box alone, whose draft may be from before a bound at the
 * place went, and nothing where it is alone at its place. A terminal's links
 * are an editor's ticks and the ikots through it, which no other box changes.
 */
export function placeToCheck(
  { now, before, mayHaveLostBound = false }: PublishedBox,
  others: readonly PlaceBox[],
): PlaceCheck {
  const places = new Set([now, ...(before ? [before] : [])].map(placeKey));
  const rest = others.filter((box) => box.id !== now.id && places.has(placeKey(box)));
  const boxes = [now, ...rest];
  const place = boxes.map((box) => box.id);
  const hasBound = mayHaveLostBound || !!before?.bound || boxes.some((box) => box.bound);
  if (rest.length === 0 && !hasBound) return { check: [], place };
  const looked = hasBound ? boxes : [now];
  return { check: looked.filter((box) => box.kind === 'hintuan').map((box) => box.id), place };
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
