import type { PartRange } from './part-range';
import { scaleSpots } from './strip-words';

interface PartScaleProps {
  part: PartRange;
  totalM: number;
  /** Where the part's two ends are, and how wide the strip is, in pixels. */
  from: number;
  to: number;
  widthPx: number;
  wordsOf: (metres: number) => string;
}

/** Under the line: how far along the part's two ends are, and the line's own. */
export function PartScale({ part, totalM, from, to, widthPx, wordsOf }: PartScaleProps) {
  const spots = scaleSpots(from, to, widthPx);
  const end = 'absolute -translate-x-1/2 font-semibold whitespace-nowrap text-text-primary';
  return (
    <div aria-hidden className="absolute inset-x-0 top-25 text-xs/4 text-text-tertiary">
      {spots.hasStart && <span className="absolute left-0">{wordsOf(0)}</span>}
      <span className={end} style={{ left: spots.from }}>
        {wordsOf(part.fromM)}
      </span>
      <span className={end} style={{ left: spots.to }}>
        {wordsOf(part.toM)}
      </span>
      {spots.hasEnd && <span className="absolute right-0">{wordsOf(totalM)}</span>}
    </div>
  );
}
