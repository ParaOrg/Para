import type { MapLibreMap } from 'maplibre-gl';

import { AnchoredCard } from './anchored-card';
import { CardFocus } from './card-focus';
import { PointCard } from './point-card';
import type { PointFacts } from './point-rows';
import { SeveralPointsCard } from './several-points-card';
import type { Drawing } from './use-drawing';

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
 * (use-draw-events.ts): one point's stands on the point itself, and several points' at the map's
 * top right, beside the map tools and under the strip where the map is too narrow for both. Neither shows while a press
 * holds the drawing: a point is dragged with nothing over the map it is dragged across.
 */
export function SelectionCard({ map, draw, points }: SelectionCardProps) {
  const { selected, controlPoints } = draw;
  if (selected.length === 0 || draw.isHolding) return null;

  if (selected.length > 1) {
    // Beside the strip once the map has room for both, 68 rem: the strip stands in the middle.
    return (
      <div className="absolute top-[calc(1rem+var(--map-safe-top))] right-19 z-10 w-80 max-w-[calc(100%-5.75rem)] rounded-2xl bg-bg-surface shadow-large @wide:top-[calc(4.75rem+var(--map-safe-top))] @min-[68rem]:top-[calc(1rem+var(--map-safe-top))]">
        <CardFocus map={map}>
          <SeveralPointsCard
            draw={draw}
            points={points.filter((p) => selected.includes(p.index))}
            count={points.length}
          />
        </CardFocus>
      </div>
    );
  }

  const position = points.findIndex((p) => p.index === selected[0]);
  const point = points.at(position);
  if (position === -1 || !point) return null;
  return (
    <AnchoredCard map={map} at={controlPoints[point.index]}>
      <CardFocus map={map}>
        <PointCard
          draw={draw}
          point={point}
          before={points[position - 1]}
          after={points[position + 1]}
          count={points.length}
        />
      </CardFocus>
    </AnchoredCard>
  );
}
