import { haversine, lineLength, pointToSegmentM, sliceLine, type LngLat } from '@/shared/utils/geo';

import { hotspotRing, type Hotspot } from './hotspots';
import { travelLine } from './ride';
import { directionEndHotspots, type Direction } from './routes';
import { passStretches } from '../geo/pass';

/*
 * Where a direction's Start and End labels sit on the map: on the route's own
 * head and tail boxes, not where its line starts and stops. A jeep whose line
 * runs on past its tail to turn round (Novaliches → Philcoa, round the circle
 * past City Hall) is still called by its tail, so its End sits on that box,
 * the turnaround drawn as the rest of the line is (the owner's call). Only
 * the labels move: the ride, its metres and its fare still run the whole line.
 */

type End = 'from' | 'to';

/** Closer than this to the line's own end, a pass is where the line starts or stops: in its box. */
const AT_THE_END_M = 1;

/**
 * Where an end's label sits along `line`, in travel order: the middle of the
 * line's first pass of `box` for the Start, its last pass for the End, where a
 * trip's dot for a box sits (rideCut). At the line's own first or last point
 * when it starts or stops in the box, when it never passes it, and with no box.
 */
export function labelAtBox(
  line: readonly LngLat[],
  box: Hotspot | null | undefined,
  end: End,
): LngLat {
  const tip = tipOf(line, end);
  if (!box?.area || line.length < 2) return tip;
  const passes = passStretches(line, hotspotRing(box));
  const pass = end === 'from' ? passes[0] : passes[passes.length - 1];
  if (!pass) return tip;
  if (haversine(tipOf(pass, end), tip) < AT_THE_END_M) return tip;
  return sliceLine(pass, 0, lineLength(pass) / 2).at(-1) ?? pass[0];
}

/** A direction's Start and End labels, each on its own box (labelAtBox); none for a line not drawn. */
export function endLabelsAt(
  v: Direction,
  hotspots: readonly Hotspot[],
): { from: LngLat; to: LngLat } | undefined {
  const line = travelLine(v, hotspots);
  if (line.length < 2) return undefined;
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const boxOf = (id: string | null) => hotspots.find((s) => s.id === id);
  return {
    from: labelAtBox(line, boxOf(fromHotspot), 'from'),
    to: labelAtBox(line, boxOf(toHotspot), 'to'),
  };
}

/**
 * Where an end of a lit direction is drawn, its label at `labelAt`, with a
 * ride picked on its trip or not (`pale`, the way not ridden on either side of
 * the ride, in travel order: useRideTo's `ridden.pale`). At its label, unless
 * the ride makes the box part of its own middle: past a picked end (the pale
 * on this side does not reach the box), or behind a picked start (the pale on
 * the other side holds it). There the end stays at the line's own first or
 * last point, the ride's own Start and End on the picks, as they were.
 */
export function endDrawnAt(
  line: readonly LngLat[],
  end: End,
  labelAt: LngLat | undefined,
  pale: readonly (readonly LngLat[])[] | undefined,
): LngLat {
  const tip = tipOf(line, end);
  if (!labelAt || !pale) return labelAt ?? tip;
  const drawn = pale.filter((l) => l.length > 1);
  const thisSide = drawn.find((l) => samePoint(tipOf(l, end), tip));
  if (thisSide) return liesOn(thisSide, labelAt) ? labelAt : tip;
  return drawn.some((l) => liesOn(l, labelAt)) ? tip : labelAt;
}

/** The line's first point for the Start, its last for the End. */
function tipOf(line: readonly LngLat[], end: End): LngLat {
  return end === 'from' ? line[0] : line[line.length - 1];
}

function samePoint(a: LngLat, b: LngLat): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/** Whether `p` is on `line`: within a few centimetres, as a point cut from the same line is. */
function liesOn(line: readonly LngLat[], p: LngLat): boolean {
  return line.some((a, i) => i > 0 && pointToSegmentM(p, line[i - 1], a) < 0.05);
}
