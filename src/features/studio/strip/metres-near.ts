import { haversine, nearestOnSegment, pointToSegmentM, type LngLat } from '@/shared/utils/geo';

/** Further along than this in one go is another pass of the line, not a drag along it, in metres. */
const JUMP_M = 500;

/**
 * How far along the line the point is, in metres, for something already at `wasM`: the nearest
 * place on it. Where the line comes by twice, as on a loop or out and back, the pass it was on is
 * kept while that is no more than `slackM` further from the point than the other.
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
    return { alongM, awayM: pointToSegmentM(point, from, to) };
  });
  if (places.length === 0) return 0;
  const nearest = places.reduce((best, place) => (place.awayM < best.awayM ? place : best));
  if (Math.abs(nearest.alongM - wasM) <= JUMP_M) return nearest.alongM;
  const onSamePass = places.filter(
    ({ alongM, awayM }) => Math.abs(alongM - wasM) <= JUMP_M && awayM <= nearest.awayM + slackM,
  );
  return onSamePass.reduce((best, place) => (place.awayM < best.awayM ? place : best), {
    ...nearest,
    awayM: Infinity,
  }).alongM;
}
