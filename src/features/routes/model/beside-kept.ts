import type { LngLat } from '@/shared/utils/geo';

import type { BesideRule, BesideStop, TravelEnds } from './beside-source';
import type { Hotspot } from './hotspots';
import type { ServedRoute } from './routes';

/** One line's answers against one list of hotspots: by route, then by the ends' ids. */
type ByRoute = WeakMap<ServedRoute, Map<string, BesideStop[]>>;

/**
 * `rule`, each answer kept: a lit direction's beside stops are asked for again
 * and again with the same line, hotspots, route and ends (its green
 * stretches, then each row of its card cutting a ride, the trip's start, a
 * tab switched back to), and the rule walks every hotspot each time.
 *
 * Kept by the line's array, the list of hotspots and the route, the very
 * objects passed, and by the ends' ids (the ends are found afresh in that
 * list on each ask, so the boxes themselves are the list's). Safe as
 * stretchesOf's keeping is (pass-stretches.ts): none of these is ever
 * changed in place, and a direction, line or list that changes is a new
 * object. A caller only reads what it gets back.
 */
export function keptRule(rule: BesideRule): BesideRule {
  const kept = new WeakMap<readonly LngLat[], WeakMap<readonly Hotspot[], ByRoute>>();
  return (line, hotspots, route, ends) => {
    const byHotspots = kept.get(line) ?? new WeakMap<readonly Hotspot[], ByRoute>();
    kept.set(line, byHotspots);
    const byRoute: ByRoute = byHotspots.get(hotspots) ?? new WeakMap();
    byHotspots.set(hotspots, byRoute);
    const byEnds = byRoute.get(route) ?? new Map<string, BesideStop[]>();
    byRoute.set(route, byEnds);
    const key = endsKey(ends);
    let stops = byEnds.get(key);
    if (!stops) {
      stops = rule(line, hotspots, route, ends);
      byEnds.set(key, stops);
    }
    return stops;
  };
}

/** The ends as a key: none on a loop, else each end's id, or none where it is not found. */
const endsKey = (ends: TravelEnds | undefined): string =>
  ends ? `${ends.from?.id ?? ''}>${ends.to?.id ?? ''}` : 'loop';
