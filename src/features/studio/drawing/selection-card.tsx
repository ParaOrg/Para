import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { AnchoredCard } from './anchored-card';
import { CardFocus } from './card-focus';
import { CardSheet } from './card-sheet';
import { PointCard } from './point-card';
import type { PointFacts } from './point-rows';
import { SeveralPointsCard } from './several-points-card';
import type { Drawing } from './use-drawing';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface SelectionCardProps {
  map: MapLibreMap;
  draw: Pick<
    Drawing,
    | 'area'
    | 'controlPoints'
    | 'segments'
    | 'selected'
    | 'select'
    | 'deleteSelected'
    | 'setStretches'
    | 'isHolding'
  >;
  /** Every point of the line, or of the outline, in the jeeps' order (pointFacts). */
  points: PointFacts[];
}

/**
 * The card of what is selected on the drawing, by a finger's tap or a mouse's click
 * (use-draw-events.ts): beside the point itself, or left of the leftmost of several; on a phone a
 * sheet along the foot. None shows while a press holds the drawing: a point is dragged with
 * nothing over the map it is dragged across.
 */
export function SelectionCard({ map, draw, points }: SelectionCardProps) {
  const isPhone = useIsPhoneScreen();
  const { selected, controlPoints } = draw;
  // Read off the line as it is now: a point just taken away may still be among the selected.
  const chosen = points.filter((p) => selected.includes(p.index) && p.index < controlPoints.length);
  const [first] = chosen;
  if (!first || draw.isHolding) return null;
  const isAlone = chosen.length === 1;
  const card = (
    <CardFocus map={map}>
      {isAlone ? (
        <PointCard draw={draw} point={first} count={points.length} {...neighbours(points, first)} />
      ) : (
        <SeveralPointsCard draw={draw} points={chosen} count={points.length} />
      )}
    </CardFocus>
  );
  if (isPhone)
    return (
      <CardSheet map={map} at={isAlone ? controlPoints[first.index] : null}>
        {card}
      </CardSheet>
    );
  return (
    <AnchoredCard
      map={map}
      at={isAlone ? controlPoints[first.index] : leftmost(chosen, controlPoints)}
      isCameraLeft={!isAlone}
    >
      {card}
    </AnchoredCard>
  );
}

/** The points each side of `point` in the jeeps' order, where it has them. */
function neighbours(points: readonly PointFacts[], point: PointFacts) {
  const position = points.indexOf(point);
  return { before: points[position - 1], after: points[position + 1] };
}

/** The leftmost of the points chosen, as a map facing north shows them. */
function leftmost(chosen: readonly PointFacts[], controlPoints: readonly LngLat[]): LngLat {
  return chosen
    .map(({ index }) => controlPoints[index])
    .reduce((left, point) => (point[0] < left[0] ? point : left));
}
