import { RouteStopSign } from '@/features/routes/cards/route-stop-sign';
import { cn } from '@/shared/utils/cn';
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

/** An end's row: the cards' Start or End pill, 24 tall, and the end's name. */
const ROW_HEIGHT = 24;

interface SketchEndProps {
  at: Point;
  kind: 'start' | 'end';
  name: string;
  isAbove: boolean;
}

/**
 * An end's pill and name (frame 5135:3141), so colour is never the only signal: right of the end
 * in the box's left half, else left of it, ending short of it; the name cut short when long.
 */
function SketchEnd({ at: [x, y], kind, name, isAbove }: SketchEndProps) {
  const isLeftHalf = x < BOX.width / 2;
  const left = isLeftHalf ? x + 12 : 4;
  const right = isLeftHalf ? BOX.width - 4 : x - 12;
  return (
    <foreignObject
      x={left}
      y={isAbove ? y - 12 - ROW_HEIGHT / 2 : y + 4}
      width={right - left}
      height={ROW_HEIGHT}
    >
      <div className={cn('flex h-full items-center gap-1.5', !isLeftHalf && 'justify-end')}>
        <RouteStopSign kind={kind} />
        <span className="min-w-0 truncate text-xs/4 font-semibold text-text-primary">{name}</span>
      </div>
    </foreignObject>
  );
}

/**
 * The route's own line in the drawer (4998:3601), not to scale: the line in the brand's violet,
 * each gap between its ways dashed in orange and named, its stops as dots, its start green and
 * its end red (the direction colours), each with the cards' Start or End pill and its name
 * beside it, in colour tokens only.
 */
export function OsmRouteSketch({ line, gaps, stops, startName, endName }: OsmRouteSketchProps) {
  const sketch = sketchOf(line, gaps, stops, BOX);
  const counted = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
  const label = `Sketch of the line. Start: ${startName || 'not named'}. End: ${endName || 'not named'}. ${counted(stops.length, 'stop')}, ${counted(gaps.length, 'gap')}.`;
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
      <SketchEnd at={sketch.start} kind="start" name={startName} isAbove={sketch.start[1] > 40} />
      <SketchEnd
        at={sketch.end}
        kind="end"
        name={endName}
        isAbove={sketch.end[1] > BOX.height - 40}
      />
    </svg>
  );
}
