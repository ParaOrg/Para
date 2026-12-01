import type { LngLat } from '@/shared/utils/geo';

import { sketchOf } from './osm-sketch-geometry';

interface OsmRouteSketchProps {
  line: readonly LngLat[];
  /** The index of the point each gap comes after. */
  gaps: readonly number[];
  stops: readonly LngLat[];
  startName: string;
  endName: string;
}

const BOX = { width: 432, height: 190, padding: 28 };

type Point = readonly [number, number];

/** A name beside an end, on the side with room: right of it in the box's left half, else left. */
function labelAt([x, y]: Point, isAbove: boolean) {
  const isLeftHalf = x < BOX.width / 2;
  return {
    x: isLeftHalf ? x + 12 : x - 12,
    y: isAbove ? y - 10 : y + 20,
    textAnchor: isLeftHalf ? ('start' as const) : ('end' as const),
  };
}

/**
 * The route's own line in the drawer (4998:3601), not to scale: the line in the brand's violet,
 * each gap between its ways dashed in orange and named, its stops as dots, its start green and
 * its end red (the direction colours), the ends' names beside them, in colour tokens only.
 */
export function OsmRouteSketch({ line, gaps, stops, startName, endName }: OsmRouteSketchProps) {
  const sketch = sketchOf(line, gaps, stops, BOX);
  const start = labelAt(sketch.start, sketch.start[1] > 40);
  const end = labelAt(sketch.end, sketch.end[1] > BOX.height - 40);
  const counted = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
  const label = `Sketch of the line from ${startName || 'its start'} to ${endName || 'its end'}: ${counted(stops.length, 'stop')}, ${counted(gaps.length, 'gap')}.`;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${BOX.width} ${BOX.height}`}
      className="block h-auto w-full text-xs font-semibold"
    >
      {sketch.runs.map((run) => (
        <polyline
          key={run.join(' ')}
          points={run.join(' ')}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-parabrand-11"
        />
      ))}
      {sketch.gaps.map(([before, after]) => (
        <g key={`${before.join(',')}-${after.join(',')}`}>
          <line
            x1={before[0]}
            y1={before[1]}
            x2={after[0]}
            y2={after[1]}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray="2 6"
            className="stroke-orange-10"
          />
          <text
            x={(before[0] + after[0]) / 2}
            y={(before[1] + after[1]) / 2 - 8}
            textAnchor="middle"
            className="fill-special-orange-fill font-medium"
          >
            gap
          </text>
        </g>
      ))}
      {sketch.stops.map(([x, y], index) => (
        // Stops can share a place; their place in the file's fixed order keeps the keys apart.
        <circle
          key={`${x},${y},${index}`}
          cx={x}
          cy={y}
          r={3.5}
          strokeWidth={2}
          className="fill-bg-surface stroke-parabrand-11"
        />
      ))}
      <circle
        cx={sketch.start[0]}
        cy={sketch.start[1]}
        r={6}
        strokeWidth={2}
        className="fill-direction-start-fill stroke-stroke-light"
      />
      <circle
        cx={sketch.end[0]}
        cy={sketch.end[1]}
        r={6}
        strokeWidth={2}
        className="fill-direction-end-fill stroke-stroke-light"
      />
      <text {...start} className="fill-text-primary">
        {startName}
      </text>
      <text {...end} className="fill-text-primary">
        {endName}
      </text>
    </svg>
  );
}
