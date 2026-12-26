import type { EndNames } from '../drawing/end-names';
import { PointMark } from '../drawing/point-mark';

/**
 * What A and B on the drawing's ends are called (Figma 72:955): OSM's first and last stop while they
 * are only likely, or, drawn into a route's empty slot, the route's own.
 */
export function LikelyEndsLegend({ ends }: { ends: EndNames }) {
  const isLikely = ends.startNote !== null;
  return (
    // A phone's map has little room, and the marks on the line's ends say it there.
    <div className="flex flex-col gap-1.5 max-sm:sr-only">
      <ul aria-label={isLikely ? 'Likely ends' : 'Ends'} className="flex flex-col gap-1">
        <LegendEnd label="A" name={ends.start} word="Start" isLikely={isLikely} />
        <LegendEnd label="B" name={ends.end} word="End" isLikely={isLikely} />
      </ul>
      {isLikely && (
        <p>
          {(ends.start || ends.end) && 'From OSM’s first and last stop. '}
          You choose the real ones, A and B, on the points list.
        </p>
      )}
    </div>
  );
}

interface LegendEndProps {
  label: 'A' | 'B';
  /** '' for an end that has no name. */
  name: string;
  word: 'Start' | 'End';
  isLikely: boolean;
}

function LegendEnd({ label, name, word, isLikely }: LegendEndProps) {
  const role = isLikely ? `Likely ${word.toLowerCase()}` : word;
  return (
    <li className="flex items-center gap-3 px-1 py-0.5">
      <PointMark label={label} />
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold break-words text-para-text-primary">{name || word}</span>{' '}
        <span>{name ? role : 'Not named'}</span>
      </span>
    </li>
  );
}
