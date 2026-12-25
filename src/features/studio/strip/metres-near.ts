import { haversine, nearestOnSegment, pointToSegmentM, type LngLat } from '@/shared/utils/geo';

/** A step along the line, to the next stretch or the one before. */
type Way = 1 | -1;

/**
 * How far along the line the point is, in metres, for something already at `wasM`: the nearest
 * place on it. Where the line comes by twice, as on a loop or out and back, the pass it was on is
 * kept while that is no more than `slackM` further from the point than the other. A pass ends where
 * the line leaves the point behind by more than that, so a drag may go any distance in one go.
 */
export function metresNear(
  line: readonly LngLat[],
  point: LngLat,
  wasM: number,
  slackM: number,
): number {
  let walked = 0;
  const places = line.slice(1).map((to, i) => {
    const from = line[i];
    const alongM = walked + haversine(from, nearestOnSegment(point, from, to).point);
    walked += haversine(from, to);
    return { alongM, awayM: pointToSegmentM(point, from, to), endM: walked };
  });
  if (places.length === 0) return 0;
  const nearest = places.reduce((best, place) => (place.awayM < best.awayM ? place : best));
  const was = places.findIndex(({ endM }) => endM >= wasM);
  const here = was === -1 ? places.length - 1 : was;
  /** The nearest place of the pass it was on, going one way along the line. */
  const onThisPass = (way: Way) => {
    let best = places[here];
    for (let i = here + way; i >= 0 && i < places.length; i += way) {
      const corner = line[way === 1 ? i : i + 1];
      if (haversine(point, corner) > best.awayM + slackM) break;
      if (places[i].awayM < best.awayM) best = places[i];
    }
    return best;
  };
  const [ahead, behind] = [onThisPass(1), onThisPass(-1)];
  const own = behind.awayM < ahead.awayM ? behind : ahead;
  return (own.awayM <= nearest.awayM + slackM ? own : nearest).alongM;
}
