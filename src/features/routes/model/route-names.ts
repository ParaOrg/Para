import type { RouteRow } from './direction-row-schema';
import { hotspotLabel, type Hotspot } from './hotspots';
import { DASH, isLoop, loopName } from './routes';

/*
 * The names the studio and the publish generate for a route and its directions. Apart from
 * routes.ts so that only the studio's chunks carry them: the public page reads the names the
 * published index already holds.
 */

/**
 * `Tala – SM Fairview`, or `Tala – Novaliches via Zabarte`.
 *
 * The naming rules R1–R4 (PLAN.md). Nothing stores this: it is generated
 * wherever a name is shown, from the two hotspots' current names, so renaming
 * a hotspot renames every route through it and no copy can fall behind.
 */
export function routeName(head: string, tail: string, via?: string | null): string {
  const base = `${head} ${DASH} ${tail}`;
  return via && via.trim() ? `${base} via ${via.trim()}` : base;
}

/**
 * `SM Fairview → Tala` — a direction named from where it leaves to where it
 * is going. Generated too: a direction is only which way round the route is
 * ridden, so it has nothing of its own to name. Both ends are said, because
 * "to Tala" beside the route name "Tala – SM Fairview" read as not reversed
 * at all on a return trip (the owner's finding).
 */
export function directionName(head: string, tail: string, reversed: boolean): string {
  return reversed ? `${tail} → ${head}` : `${head} → ${tail}`;
}

type HotspotName = Pick<Hotspot, 'id' | 'name' | 'informal'>;

interface Unnamed {
  reversed: boolean;
  name: string | null;
  route: Pick<RouteRow, 'signboard' | 'headHotspotId' | 'tailHotspotId' | 'via'> & {
    isLoop?: boolean;
  };
}

/**
 * Fill in the generated names from the hotspots at each route's ends. Nothing
 * stores them (R1), so a renamed hotspot shows its new name on the next load
 * or the next publish, and no copy can fall behind. The name read is the
 * hotspot's informal one when it has one (hotspotLabel, 0007): a route is
 * `Tala – SM Fairview`, never `Tala Jeepney Terminal – SM Fairview Terminal A`.
 *
 * A route whose ends cannot be found falls back to its signboard: the foreign
 * keys make that impossible from the database, so it only means an old file.
 */
export function nameDirections<V extends Unnamed>(
  directions: V[],
  hotspots: HotspotName[],
): (V & { route: V['route'] & { name: string } })[] {
  const byId = new Map(hotspots.map((s) => [s.id, hotspotLabel(s)]));
  return directions.map((v) => {
    // A loop is called by its signboard: there are no ends to read it from.
    if (isLoop(v)) {
      const loop = loopName(v.route.signboard, v.route.via);
      return { ...v, name: loop, route: { ...v.route, name: loop } };
    }
    const head = v.route.headHotspotId === null ? undefined : byId.get(v.route.headHotspotId);
    const tail = v.route.tailHotspotId === null ? undefined : byId.get(v.route.tailHotspotId);
    if (!head || !tail) {
      return { ...v, route: { ...v.route, name: v.route.signboard ?? '(unnamed)' } };
    }
    return {
      ...v,
      name: directionName(head, tail, v.reversed),
      route: { ...v.route, name: routeName(head, tail, v.route.via) },
    };
  });
}
