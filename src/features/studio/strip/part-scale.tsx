import type { PartRange } from './part-range';
import { endSpots, scaleTicks } from './strip-words';

interface PartScaleProps {
  part: PartRange;
  totalM: number;
  /** Where the part's two ends are, and how wide the strip is, in pixels. */
  from: number;
  to: number;
  widthPx: number;
  wordsOf: (metres: number) => string;
}

/** How far along the part's two ends are, over the line, and the line's own kilometres under it. */
export function PartScale({ part, totalM, from, to, widthPx, wordsOf }: PartScaleProps) {
  const spots = endSpots(from, to, widthPx);
  const end = 'absolute top-3.5 -translate-x-1/2 font-bold text-para-text-action';
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 text-xs/4 font-medium whitespace-nowrap text-para-text-secondary"
    >
      <span className={end} style={{ left: spots.from }}>
        {wordsOf(part.fromM)}
      </span>
      <span className={end} style={{ left: spots.to }}>
        {wordsOf(part.toM)}
      </span>
      <span className="absolute top-17.5 left-0">{wordsOf(0)}</span>
      {scaleTicks(totalM, widthPx).map(({ metres, left }) => (
        <span key={metres} className="absolute top-17.5 -translate-x-1/2" style={{ left }}>
          {wordsOf(metres)}
        </span>
      ))}
      <span className="absolute top-17.5 right-0">{wordsOf(totalM)}</span>
    </div>
  );
}
