import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { endRows, ROW_HEIGHT, type EndRow } from './osm-sketch-ends';
import { sketchOf } from './osm-sketch-geometry';

interface OsmRouteSketchProps {
  line: readonly LngLat[];
  /** The index of the point each gap comes after. */
  gaps: readonly number[];
  stops: readonly LngLat[];
  startName: string;
  endName: string;
}

/** A stop, or an end: white, ringed in the line's blue. */
const DOT = 'fill-para-surface-default stroke-blue-9';

const BOX = { width: 384, height: 180, padding: 28 };

interface SketchEndProps {
  row: EndRow;
  /** Which end it is, "Start" or "End", so neither rests on where it stands. */
  end: 'Start' | 'End';
  name: string;
}

/** An end and its name. It stands on the box's own grey, so the line never runs through it. */
function SketchEnd({ row, end, name }: SketchEndProps) {
  return (
    <foreignObject x={row.x} y={row.y} width={row.width} height={ROW_HEIGHT}>
      <div className={cn('flex h-full items-center', !row.isLeftHalf && 'justify-end')}>
        <span className="min-w-0 truncate rounded-sm bg-para-surface-sunken px-0.5 text-xs/4 font-semibold text-para-text-primary">
          {name ? `${end}: ${name}` : end}
        </span>
      </div>
    </foreignObject>
  );
}

/**
 * The route's own line (Figma 71:1110), not to scale: the line in a drawn route's blue, each gap
 * between its parts dashed in amber, its stops as dots and its two ends as larger ones, each end
 * named beside it.
 */
export function OsmRouteSketch({ line, gaps, stops, startName, endName }: OsmRouteSketchProps) {
  const sketch = sketchOf(line, gaps, stops, BOX);
  const [startRow, endRow] = endRows(sketch.start, sketch.end, BOX);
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
          className="stroke-blue-9"
        />
      ))}
      {sketch.gaps.map(([before, after]) => (
        <line
          key={`${before.join(',')}-${after.join(',')}`}
          x1={before[0]}
          y1={before[1]}
          x2={after[0]}
          y2={after[1]}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray="2 6"
          className="stroke-para-icon-warning"
        />
      ))}
      {sketch.stops.map(([x, y], index) => (
        // Stops can share a place; their place in the file's fixed order keeps the keys apart.
        <circle key={`${x},${y},${index}`} cx={x} cy={y} r={3} strokeWidth={2} className={DOT} />
      ))}
      <circle cx={sketch.start[0]} cy={sketch.start[1]} r={5.5} strokeWidth={3} className={DOT} />
      <circle cx={sketch.end[0]} cy={sketch.end[1]} r={5.5} strokeWidth={3} className={DOT} />
      <SketchEnd row={startRow} end="Start" name={startName} />
      <SketchEnd row={endRow} end="End" name={endName} />
    </svg>
  );
}
