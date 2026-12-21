import { sliceLine, type LngLat } from '@/shared/utils/geo';

import { directionEndBoxes } from './end-boxes';
import { nameOnMap, type Hotspot } from './hotspots';
import { travelLine } from './ride';
import type { Direction } from './routes';

/*
 * Where a direction's Start and End labels sit on the map: where its own ends
 * lie along its line (end-boxes.ts), not where its line starts and stops. A
 * jeep that runs on past Philcoa to turn round by City Hall is still marked at
 * Philcoa, and one that sets off from Phase 5 on its way to Kanlaon, a box of
 * the same place, at Phase 5; each hotspot it passes beyond gets its stop's
 * name on its box, as the trip's stops do, and the line just ends.
 */

/**
 * A hotspot the line passes beyond a moved label, named on its box as the
 * trip's stops are, the nearest the label of boxes of one written name passed
 * one after another: `name` as the map names a box, `at` and `metres` the
 * middle of the line's pass of it, where a stop's dot sits (rowStops), and
 * `boxIds`, every box it stands for, its own first.
 */
export interface PassedStop {
  hotspotId: string;
  boxIds: string[];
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

/**
 * A direction's Start and End labels, where its own ends lie along its travel
 * line (directionEndBoxes), and the stops beyond them. A loop has no ends to
 * move. Undefined for a line not drawn.
 */
export function endLabelsAt(v: Direction, hotspots: readonly Hotspot[]): EndLabels | undefined {
  const line = travelLine(v, hotspots);
  if (line.length < 2) return undefined;
  const { fromM, toM, lineM, passes, headPass, tailPass } = directionEndBoxes(v, hotspots, line);
  const pointAt = (m: number) => sliceLine(line, 0, m).at(-1) ?? line[0];
  // Each hotspot passed before the Start's box or after the End's, once, where it is first.
  const beyond = passes
    .filter((p) => (headPass && p.to < headPass.from) || (tailPass && p.from > tailPass.to))
    .filter((p, i, all) => all.findIndex((q) => q.hotspot === p.hotspot) === i)
    .map((p) => ({
      hotspotId: p.hotspot.id,
      boxIds: [p.hotspot.id],
      name: nameOnMap(p.hotspot),
      at: pointAt(p.m),
      metres: p.m,
    }));
  // One written name on the ground is one stop to a commuter: boxes of one name passed one after
  // another beyond a label (a box on each side of the road) are one stop, at the box nearest it.
  const isBefore = (s: PassedStop) => s.metres < fromM;
  const isOneStop = (a: PassedStop, b: PassedStop | undefined) =>
    !!b && isBefore(a) === isBefore(b) && a.name === b.name;
  // Walked from each label outwards, so the box kept is the one nearest it.
  const outwards = [...beyond.filter(isBefore).reverse(), ...beyond.filter((s) => !isBefore(s))];
  const kept: PassedStop[] = [];
  for (const [i, s] of outwards.entries()) {
    const run = kept.at(-1);
    if (run && isOneStop(s, outwards[i - 1])) run.boxIds.push(s.hotspotId);
    else kept.push(s);
  }
  const stops = kept.sort((a, b) => a.metres - b.metres);
  return {
    from: headPass ? pointAt(fromM) : line[0],
    to: tailPass ? pointAt(toM) : line[line.length - 1],
    fromM,
    toM,
    lineM,
    beyond: stops,
  };
}
