import { normaliseName, hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { placeKey } from '@/features/routes/model/places';
import type { DirectionRow } from '@/features/routes/model/routes';
import { haversine, type LngLat } from '@/shared/utils/geo';

/**
 * The places a route can end at, for the save panel's two pickers, and the panel's
 * first guess at its ends: pure, so tests/unit/places-test.mjs can hold them.
 */

/** The hotspot nearest a point, by centroid. Only a starting guess for the picker. */
export function nearestHotspot(hotspots: HotspotRow[], to: LngLat | undefined): string {
  if (!to || hotspots.length === 0) return '';
  let best = hotspots[0];
  let bestD = haversine(best.point.coordinates, to);
  for (const s of hotspots.slice(1)) {
    const d = haversine(s.point.coordinates, to);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best.id;
}

/**
 * A place a route can end at. A route ends at SM Fairview, not at one of the
 * five boxes drawn there: boxes that share the name people say are one place,
 * so the pickers list places, and a place's terminals by ground name when it
 * has several. Case-folded, because "SM fairview" typed once must not become
 * a second place in the list. The row a route actually references is `boxFor`.
 */
export interface Place {
  key: string;
  label: string;
  boxes: HotspotRow[];
  /** By ground name, the first naming the place: one order however they were drawn. */
  terminals: HotspotRow[];
}

/** Every place, the ones with a terminal first, then by name. */
export function groupPlaces(hotspots: HotspotRow[]): Place[] {
  const byKey = new Map<string, Place>();
  for (const s of hotspots) {
    const key = placeKey(s);
    const place = byKey.get(key) ?? { key, label: hotspotLabel(s), boxes: [], terminals: [] };
    place.boxes.push(s);
    if (s.kind === 'terminal') place.terminals.push(s);
    byKey.set(key, place);
  }
  const places = [...byKey.values()];
  for (const place of places) {
    place.terminals.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    if (place.terminals[0]) place.label = hotspotLabel(place.terminals[0]);
  }
  const hasTerminal = (p: Place) => Number(p.terminals.length > 0);
  return places.sort((a, b) => hasTerminal(b) - hasTerminal(a) || a.label.localeCompare(b.label));
}

/**
 * The box a chosen place stands on, since `route.headHotspotId` references one
 * row: its terminal nearest that end of the line (its first with no end), else
 * its box nearest — the one the jeep actually stops at.
 */
export function boxFor(place: Place, to: LngLat | undefined): string {
  if (place.terminals.length === 0) return nearestHotspot(place.boxes, to);
  return nearestHotspot(place.terminals, to) || place.terminals[0].id;
}

/**
 * The terminal already standing at the place this box would join, if any:
 * a place has one terminal. The database refuses the second one
 * (0014_terminal_place_unique.sql); this says so before the save, in the
 * form, without a round trip. The place is read as hotspotLabel reads it, so a
 * box whose informal name is left blank joins the place its name
 * says. Two terminals both named "Tala" with nothing informal are one place.
 */
export function terminalAlreadyAt(
  hotspots: HotspotRow[],
  box: { id: string | null; name: string; informal: string },
): HotspotRow | null {
  const key = placeKey({
    name: normaliseName(box.name),
    informal: normaliseName(box.informal) || null,
  });
  if (!key) return null;
  return (
    hotspots.find((s) => s.kind === 'terminal' && s.id !== box.id && placeKey(s) === key) ?? null
  );
}

/**
 * The box of a place already standing under this name, if any: grouped by the
 * same key the pickers group by (placeKey), so case and spacing count as they
 * do there. `exceptId` is a row of the caller's own, never its own match.
 */
export function placeAlreadyNamed(
  hotspots: HotspotRow[],
  box: { name: string; informal: string },
  exceptId: string | null = null,
): HotspotRow | null {
  const key = placeKey({
    name: normaliseName(box.name),
    informal: normaliseName(box.informal) || null,
  });
  if (!key) return null;
  return hotspots.find((s) => s.id !== exceptId && placeKey(s) === key) ?? null;
}

/** The place a box belongs to, if any. */
export function placeOfBox(places: Place[], id: string): Place | undefined {
  return places.find((p) => p.boxes.some((s) => s.id === id));
}

/**
 * The line's ends by the route's head: [nearHead, nearTail]. Where a picked
 * end's box is looked for: at the end of the line nearer the route's head,
 * and the tail at the other — whichever way it was drawn; a new route's line
 * (no head yet) starts at its head.
 */
export function endsByHead(
  line: LngLat[],
  head: HotspotRow | undefined,
): [LngLat | undefined, LngLat | undefined] {
  const lineStart = line[0];
  const lineEnd = line[line.length - 1];
  const startsAtHead =
    !head ||
    !lineStart ||
    !lineEnd ||
    haversine(lineStart, head.point.coordinates) <= haversine(lineEnd, head.point.coordinates);
  return startsAtHead ? [lineStart, lineEnd] : [lineEnd, lineStart];
}

/**
 * The box a line end is guessed to stand at: the nearest box, then that box's
 * place, then that place's box nearest the end (boxFor); '' when there is none.
 */
export function guessBox(places: Place[], hotspots: HotspotRow[], to: LngLat | undefined): string {
  const place = placeOfBox(places, nearestHotspot(hotspots, to));
  return place ? boxFor(place, to) : '';
}

/**
 * A new route's two ends, [head, tail], guessed from its line. The guess reads
 * the line's own order: it starts at the head. A return trip starts at the
 * tail, so when the guessed pair is already a route the other way round, that
 * route is the one meant — the head is where its jeeps wait.
 */
export function guessEnds(
  places: Place[],
  hotspots: HotspotRow[],
  line: LngLat[],
  directions: DirectionRow[],
): [string, string] {
  const h = guessBox(places, hotspots, line[0]);
  const t = guessBox(places, hotspots, line[line.length - 1]);
  const swapped = directions.some(
    (v) => v.route.headHotspotId === t && v.route.tailHotspotId === h,
  );
  return swapped ? [t, h] : [h, t];
}
