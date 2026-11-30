import { sliceLine, type LngLat } from '@/shared/utils/geo';

import { hotspotRing, nameOnMap, type Hotspot } from './hotspots';
import { placeKey } from './places';
import { travelLine } from './ride';
import { directionEndHotspots, isLoop, servedBy, type Direction } from './routes';
import { metresOf, passesAlong } from '../geo/passes-along';

/*
 * Where a direction's Start and End labels sit on the map: on the first box
 * of its head's place that its line passes, when it passes the route's own
 * head box, and on the route's own tail box, not where its line starts and
 * stops. A jeep that runs on past Philcoa to turn round by City Hall is still
 * marked at Philcoa, and one that sets off
 * from Phase 5 on its way to Kanlaon, a box of the same place, at Phase 5;
 * each hotspot it passes beyond gets its stop's name on its box, as the
 * trip's stops do, and the line just ends. Only the labels move: the ride,
 * its metres and its fare still run the whole line.
 */

/**
 * A hotspot the line passes beyond a moved label, named on its box as the
 * trip's stops are, the nearest the label of boxes of one written name passed
 * one after another: `name` as the map names a box, `at` and `metres` the
 * middle of the line's pass of it, where a stop's dot sits (rowStops).
 */
export interface PassedStop {
  hotspotId: string;
  name: string;
  at: LngLat;
  metres: number;
}

/**
 * Where a direction's Start and End labels sit, and how far along its travel
 * line (`lineM` long) in metres; and `beyond`, each stop the line passes
 * before a Start that moved or after an End that moved, in travel order: a
 * hotspot, or boxes of one written name passed one after another.
 */
export interface EndLabels {
  from: LngLat;
  to: LngLat;
  fromM: number;
  toM: number;
  lineM: number;
  beyond: PassedStop[];
}

/** Closer than this, two places along a line are one: a pass that reaches the line's end is in its box. */
const SAME_M = 1;

/**
 * A direction's Start and End labels: the middle of its line's first pass of
 * any box of the head's place, and of its last pass of the route's own tail
 * box. Each stays at the line's own first or last point when the line starts
 * or stops in that box, or never passes the route's own head or tail box;
 * both stay when the End would come
 * before the Start. A loop has no ends to move. Undefined for a line not
 * drawn.
 */
export function endLabelsAt(v: Direction, hotspots: readonly Hotspot[]): EndLabels | undefined {
  const line = travelLine(v, hotspots);
  if (line.length < 2) return undefined;
  const along = metresOf(line);
  const lineM = along[along.length - 1];
  const tips = { from: line[0], to: line[line.length - 1], fromM: 0, toM: lineM, lineM };
  const route = v.route;
  if (isLoop(v) || !route) return { ...tips, beyond: [] };
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const head = hotspots.find((s) => s.id === fromHotspot);
  const tail = hotspots.find((s) => s.id === toHotspot);
  // Every pass of every box the direction stops at, in travel order, by the metres of its middle.
  const passes = hotspots
    .filter((s) => s.area && servedBy(s, route))
    .flatMap((s) =>
      passesAlong(line, along, hotspotRing(s)).map((p) => ({ s, ...p, m: (p.from + p.to) / 2 })),
    )
    .sort((a, b) => a.m - b.m);
  // A line that passes the head's own box starts where it first meets the head's place,
  // whichever of its boxes that is; one that never passes it keeps the Start at its own point.
  const headPlace = head && placeKey(head);
  const headPass = passes.some((p) => p.s === head)
    ? passes.find((p) => placeKey(p.s) === headPlace)
    : undefined;
  const tailPass = passes.findLast((p) => p.s === tail);
  const fromM = headPass && headPass.from > SAME_M ? headPass.m : 0;
  const toM = tailPass && tailPass.to < lineM - SAME_M ? tailPass.m : lineM;
  if (toM < fromM) return { ...tips, beyond: [] };
  const pointAt = (m: number) => sliceLine(line, 0, m).at(-1) ?? line[0];
  // Each hotspot passed before the Start's box or after the End's, once, where it is first.
  const beyond = passes
    .filter(
      (p) =>
        (fromM > 0 && p.to < (headPass?.from ?? 0)) ||
        (toM < lineM && p.from > (tailPass?.to ?? lineM)),
    )
    .filter((p, i, all) => all.findIndex((q) => q.s === p.s) === i)
    .map((p) => ({ hotspotId: p.s.id, name: nameOnMap(p.s), at: pointAt(p.m), metres: p.m }));
  // One written name on the ground is one stop to a commuter: boxes of one name passed one after
  // another beyond a label (a box on each side of the road) are one stop, at the box nearest it.
  const isBefore = (s: PassedStop) => s.metres < fromM;
  const stops = beyond.filter((s, i) => {
    const nearer = isBefore(s) ? beyond[i + 1] : beyond[i - 1];
    return !nearer || isBefore(nearer) !== isBefore(s) || nearer.name !== s.name;
  });
  const from = fromM > 0 ? pointAt(fromM) : tips.from;
  return { ...tips, from, to: toM < lineM ? pointAt(toM) : tips.to, fromM, toM, beyond: stops };
}
