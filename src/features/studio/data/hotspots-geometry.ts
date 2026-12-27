import { passIndex } from '@/features/routes/geo/pass';
import { firstTouchIndex, type Ring } from '@/features/routes/geo/ring';
import { travelEndsOf } from '@/features/routes/model/beside-source';
import { boundIndex, type Bounded } from '@/features/routes/model/bound-rule';
import type { Hotspot } from '@/features/routes/model/hotspots';
import { servedBy, directionLine, isLoop, type DirectionRow } from '@/features/routes/model/routes';
import { besideIndex } from '@/features/routes/model/stops-along';

import { entryDistance } from './hotspot-ring';

// Pure functions, so they can be unit-tested, and so the save panel can show
// exactly what a save will write before it writes it.

/**
 * Which directions pass this outline, and where along each one. This is a
 * hintuan's whole route list, by the one rule in `passIndex` — the same one
 * the route side's `hintuansAlong` asks, so a box saved before or after its
 * route ends up linked the same way. `line` is the station's train line,
 * null for any other hintuan: a direction that does not stop here is not
 * linked however near it runs (servedBy). With `beside`, the box's own
 * names and every saved hotspot, a road direction whose line passes no box of
 * its place and runs beside this one is linked too (stops-along.ts). With a
 * `bound`, the box's own, a direction going the other way is not linked
 * (bound-rule.ts, ADR 0021), unless the box is its own start or end.
 */
export function linksThrough(
  ring: Ring,
  directions: DirectionRow[],
  line: string | null,
  beside?: { box: Pick<Hotspot, 'id' | 'name' | 'informal'>; hotspots: readonly Hotspot[] },
  bound: Bounded['bound'] = null,
): { directionId: string; sequence: number }[] {
  const out: { directionId: string; sequence: number }[] = [];
  for (const v of directions) {
    if (!servedBy({ line }, v.route)) continue;
    const shape = directionLine(v);
    const ends = beside && travelEndsOf(v, beside.hotspots);
    const box = { id: beside?.box.id ?? '', bound };
    const passed = boundIndex(shape, ring, box, passIndex(shape, ring), v.route, ends);
    const idx =
      passed >= 0 || !beside
        ? passed
        : besideIndex(shape, ring, { ...beside.box, line, bound }, beside.hotspots, v.route, ends);
    if (idx >= 0) out.push({ directionId: v.id, sequence: idx });
  }
  return out;
}

/**
 * Of these links (linksThrough's), the directions whose line does not pass
 * the outline: linked because they run beside it (stops-along.ts). What the
 * hotspot panel marks "beside".
 */
export function besideOnly(
  ring: Ring,
  links: readonly { directionId: string }[],
  directions: readonly DirectionRow[],
): Set<string> {
  const byId = new Map(directions.map((v) => [v.id, v]));
  return new Set(
    links
      .filter((l) => {
        const v = byId.get(l.directionId);
        return v !== undefined && passIndex(directionLine(v), ring) < 0;
      })
      .map((l) => l.directionId),
  );
}

/**
 * A terminal's links: the directions the owner ticked, and every ikot the
 * outline is passed by. An ikot has no ends, so a terminal on it is a place
 * like a hintuan and is linked by the line (the ticks never carry one, and a
 * stale link to an ikot the outline no longer meets is dropped). `sequence`
 * is where the direction first meets the outline, 0 when a ticked route never
 * enters it. A `bound`, the terminal's own, takes no tick away: it is asked
 * of the ikots only.
 */
export function terminalLinks(
  ring: Ring,
  ticked: readonly string[],
  directions: DirectionRow[],
  bound: Bounded['bound'] = null,
): { directionId: string; sequence: number }[] {
  const byId = new Map(directions.map((v) => [v.id, v]));
  const chosen = ticked.flatMap((id) => {
    const v = byId.get(id);
    if (!v || isLoop(v)) return [];
    return [{ directionId: id, sequence: Math.max(0, firstTouchIndex(directionLine(v), ring)) }];
  });
  const loops = linksThrough(ring, directions.filter(isLoop), null, undefined, bound);
  return [...chosen, ...loops];
}

/** How far into a route "starts here" still holds, in metres. */
const STARTS_WITHIN_M = 100;

/**
 * Directions that begin at this outline — the pre-ticked suggestion for a
 * terminal. The owner adjusts from there.
 *
 * "Begins at" means the route touches the outline within its first 100 m,
 * not that its very first vertex is inside: a hand-traced corner is often a
 * metre or two off the road, and the first real terminal traced (Tala) had
 * the route start 20 cm outside its outline.
 */
export function directionsStartingIn(ring: Ring, directions: DirectionRow[]): string[] {
  return directions
    .filter((v) => {
      const d = entryDistance(directionLine(v), ring);
      return d >= 0 && d <= STARTS_WITHIN_M;
    })
    .map((v) => v.id);
}
