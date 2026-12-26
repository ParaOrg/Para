import { endSlider } from './end-slider';
import { PartHandle } from './part-handle';
import type { PartEnd, PartRange } from './part-range';
import { PartScale } from './part-scale';
import { Strip } from './strip';
import { EDGE_PX, pxAt } from './strip-layout';
import { StripLine } from './strip-line';
import { StripMarkLook } from './strip-mark';
import type { PlainMark, StretchLook, StripStretch } from './strip-parts';
import { useEndDrag } from './use-end-drag';
import { useWidth } from './use-width';

const ENDS: readonly PartEnd[] = ['from', 'to'];

interface PartStripProps {
  title: string;
  summary?: string;
  /** The whole line, in metres, and the part taken of it. */
  totalM: number;
  part: PartRange;
  /** What stands along the line, to see what the part holds; none is a button here. */
  marks: readonly PlainMark[];
  wordsOf: (metres: number) => string;
  onMove: (end: PartEnd, metres: number) => void;
  /** The part is being used: neither end moves. */
  isLocked: boolean;
}

const stretch = (look: StretchLook, from: number, to: number): StripStretch => ({
  key: `${look}-${from === 0 ? 'before' : 'after'}`,
  look,
  from,
  to,
  label: '',
  short: '',
});

/** A line with a part taken of it (the studio's Figma, J5): the rest grey, a handle on either end. */
export function PartStrip({
  title,
  summary,
  totalM,
  part,
  marks,
  wordsOf,
  onMove,
  isLocked,
}: PartStripProps) {
  const { ref, widthPx } = useWidth<HTMLDivElement>();
  const linePx = Math.max(0, widthPx - 2 * EDGE_PX);
  const [start, end] = [part.fromM / totalM, part.toM / totalM];
  const [from, to] = [pxAt(start, widthPx), pxAt(end, widthPx)];
  const dragOf = useEndDrag({ trackRef: ref, linePx, totalM, part, onMove });

  return (
    <Strip title={title} summary={summary}>
      <div ref={ref} className="relative h-21">
        <StripLine
          stretches={[
            ...(start > 0 ? [stretch('left-out', 0, start)] : []),
            stretch('ride', start, end),
            ...(end < 1 ? [stretch('left-out', end, 1)] : []),
          ]}
        />
        <ul aria-hidden>
          {marks.map(({ key, at, icon }) => (
            <li
              key={key}
              data-mark={key}
              className="absolute top-12.5 -translate-1/2"
              style={{ left: pxAt(at, widthPx) }}
            >
              <StripMarkLook icon={icon} />
            </li>
          ))}
        </ul>
        {ENDS.map((which) => (
          <div
            key={which}
            {...endSlider({ part, end: which, totalM, wordsOf, where: 'on the strip', isLocked })}
            className="absolute top-12.5 z-1 -translate-1/2 cursor-ew-resize touch-none rounded-full"
            style={{ left: which === 'from' ? from : to }}
            {...dragOf(which)}
          >
            <PartHandle />
          </div>
        ))}
        <PartScale {...{ part, totalM, from, to, widthPx, wordsOf }} />
      </div>
    </Strip>
  );
}
