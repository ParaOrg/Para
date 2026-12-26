import { directionEnds, isLoop, type Direction } from '@/features/routes/model/routes';

/** A direction as a heading or a row names it: "Cubao to Marikina", or an ikot's own name. */
export function directionTitle(direction: Direction): string {
  const { from, to } = directionEnds(direction);
  return isLoop(direction) ? from : `${from} to ${to}`;
}
