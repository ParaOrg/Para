import type { LngLat } from '@/shared/utils/geo';

import type { BesideRule, BesideStop } from './beside-source';
import type { Hotspot } from './hotspots';
import type { ServedRoute } from './routes';

/** The rule as the reader keeps it: its answers shared between callers, so read only. */
export type KeptRule = (...ask: Parameters<BesideRule>) => readonly BesideStop[];

/** A loop's ends, which it has none of, as a key. */
const LOOP = 'loop';

/** One line's answers against one list of hotspots: by route, then by the end it leaves from, then the one it goes to. */
type ByRoute = WeakMap<
  ServedRoute,
  Map<Hotspot | undefined | typeof LOOP, Map<Hotspot | undefined, readonly BesideStop[]>>
>;

/**
 * `rule`, each answer kept: a lit direction's beside stops are asked for again
 * and again with the same line, hotspots, route and ends (its green
 * stretches, then each row of its card cutting a ride, the trip's start, a
 * tab switched back to), and the rule walks every hotspot each time.
 *
 * Kept by the very objects passed: the line's array, the list of hotspots,
 * the route and each end's box. Safe as stretchesOf's keeping is
 * (pass-stretches.ts): none of these is ever changed in place, and one that
 * changes is a new object.
 */
export function keptRule(rule: BesideRule): KeptRule {
  const kept = new WeakMap<readonly LngLat[], WeakMap<readonly Hotspot[], ByRoute>>();
  return (line, hotspots, route, ends) => {
    const byHotspots = kept.get(line) ?? new WeakMap<readonly Hotspot[], ByRoute>();
    kept.set(line, byHotspots);
    const byRoute: ByRoute = byHotspots.get(hotspots) ?? new WeakMap();
    byHotspots.set(hotspots, byRoute);
    const byFrom = byRoute.get(route) ?? new Map();
    byRoute.set(route, byFrom);
    const from = ends ? ends.from : LOOP;
    const byTo = byFrom.get(from) ?? new Map<Hotspot | undefined, readonly BesideStop[]>();
    byFrom.set(from, byTo);
    let stops = byTo.get(ends?.to);
    if (!stops) {
      stops = rule(line, hotspots, route, ends);
      byTo.set(ends?.to, stops);
    }
    return stops;
  };
}
