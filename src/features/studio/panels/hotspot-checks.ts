import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

import { placeAlreadyNamed } from './places';
import { ringCrossesItself } from '../data/hotspot-ring';
import type { HotspotKind } from '../drawing/drawing-types';

/**
 * What the hotspot panel works out from its form, pure, so
 * tests/unit/hotspot-checks-test.mjs can hold it.
 */

/** What the panel's two lists read of a direction: its ids, its name and its route's. */
export interface ListedDirection {
  id: string;
  routeId: string;
  name: string | null;
  route?: { name: string } | null;
}

/** Directions under their route's generated name, the routes in name order. */
export interface SignboardGroup<TDirection extends ListedDirection = ListedDirection> {
  /** The route's id: two routes may share a name. */
  routeId: string;
  signboard: string;
  directions: TDirection[];
}

/** Directions grouped under their route's generated name, for both lists. */
export function groupBySignboard<TDirection extends ListedDirection>(
  directions: readonly TDirection[],
): SignboardGroup<TDirection>[] {
  const groups = new Map<string, SignboardGroup<TDirection>>();
  for (const v of directions) {
    const key = v.routeId;
    const g = groups.get(key) ?? {
      routeId: key,
      signboard: v.route?.name ?? '(unnamed)',
      directions: [],
    };
    g.directions.push(v);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.signboard.localeCompare(b.signboard));
}

/**
 * The informal names already in use, but `exceptId`'s, each once whatever
 * its case, in name order: offered as suggestions so a second box for the
 * same place joins the group instead of starting "SM  Fairview".
 */
export function knownInformalNames(
  hotspots: readonly HotspotRow[],
  exceptId: string | undefined,
): string[] {
  const seen = new Map<string, string>();
  for (const s of hotspots) {
    if (s.id === exceptId) continue;
    const label = hotspotLabel(s);
    seen.set(label.toLowerCase(), label);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * The ticks a hotspot's panel opens with, or null to pre-tick the directions that start inside
 * the outline once their lines are read: a new hotspot, and a saved terminal that links nothing,
 * which a terminal drawn before its routes is. A saved terminal with links keeps exactly those.
 */
export function ticksAtOpening(
  kind: HotspotKind,
  saved: HotspotRow | null,
  savedLinks: readonly string[],
): Set<string> | null {
  if (!saved) return null;
  if (kind === 'terminal' && savedLinks.length === 0) return null;
  return new Set(savedLinks);
}

/**
 * A terminal's checklist: pre-ticked from `startTicks` (null: not yet
 * known), with the owner's own ticks and unticks in `chosen` over it.
 */
export function tickedDirections(
  startTicks: ReadonlySet<string> | null,
  chosen: ReadonlyMap<string, boolean>,
): Set<string> {
  const t = new Set(startTicks ?? []);
  for (const [id, on] of chosen) {
    if (on) t.add(id);
    else t.delete(id);
  }
  return t;
}

/**
 * Why the save panel's new-place form refuses a name already standing as a place; null to go
 * ahead. A terminal may join that place: the route ends on the place's terminal nearest the
 * line's end, which is the one made there. A hintuan may not: where the place has a terminal, the
 * route ends on that terminal, not on the box made here, so the editor picks the place from the
 * list or names this one apart.
 */
export function newPlaceRefusal(
  hotspots: HotspotRow[],
  place: { kind: HotspotKind; name: string; informal: string },
): string | null {
  if (place.kind === 'terminal') return null;
  const named = placeAlreadyNamed(hotspots, place);
  if (!named) return null;
  return `${hotspotLabel(named)} is already a place: pick it from the list, or give this one its own name.`;
}

/** What the save reads from the form, beside what it writes. */
export interface HotspotCheck {
  ring: LngLat[];
  /** Every saved hotspot. */
  hotspots: HotspotRow[];
  /** The row this save writes, or null for a new one. */
  hotspotId: string | null;
}

/** Said of an outline that crosses itself, as it is drawn and where a save refuses it. */
export const CROSSED_BOX =
  'Two sides of this outline cross each other. Move a corner so the outline goes round the box once, then save.';

/** Why the panel refuses a save, before it writes anything; null to go ahead. */
export function hotspotRefusal(check: HotspotCheck): string | null {
  return ringCrossesItself(check.ring) ? CROSSED_BOX : null;
}
