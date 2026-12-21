import { pointToSegmentM, type LngLat } from './geo';

/*
 * What a line goes through before it is saved or published: rounding and thinning. Apart from
 * geo.ts so that only the pages that save (the studio, the contributor page's upload) and the
 * publish carry it: the public page reads lines already rounded and thinned.
 */

/**
 * Six decimals, about 0.1 m: what a save keeps of a coordinate. The router
 * and the mouse give 15 or more, and those digits measured half of every
 * row. The publish script rounds the same way, so a published point is the
 * saved one.
 */
export const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

/** The point with both coordinates rounded to 6 decimals. */
export const roundLngLat = (p: LngLat): LngLat => [round6(p[0]), round6(p[1])];

/**
 * The line thinned so that no point of it strays more than `epsilonM` metres
 * (Douglas–Peucker); the first and last points always stay.
 */
export function simplifyLine(line: readonly LngLat[], epsilonM: number): LngLat[] {
  if (line.length <= 2) return line.slice();
  const keep = new Array<boolean>(line.length).fill(false);
  keep[0] = keep[line.length - 1] = true;
  const stack: [number, number][] = [[0, line.length - 1]];
  for (let span = stack.pop(); span; span = stack.pop()) {
    const [a, b] = span;
    let worst = -1;
    let worstD = epsilonM;
    for (let i = a + 1; i < b; i++) {
      const d = pointToSegmentM(line[i], line[a], line[b]);
      if (d > worstD) {
        worstD = d;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = true;
      stack.push([a, worst], [worst, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** How far an overview may stray from its line: the published index's (publish-map.mjs, OVERVIEW_M). */
export const OVERVIEW_M = 5;

const round5 = (n: number): number => Math.round(n * 1e5) / 1e5;

/**
 * A line's overview: thinned at 5 m, five decimals (about 1 m) — a quarter of
 * the points, and the line itself to the eye until a pixel is under 5 m.
 * What the editor's list draws (0009); the public index carries the same
 * 5 m and five decimals, thinned by the publish's own measure.
 */
export function overviewOf(line: readonly LngLat[]): LngLat[] {
  return simplifyLine(line, OVERVIEW_M).map(([x, y]) => [round5(x), round5(y)]);
}
