import { endSlider } from './end-slider';
import { PartHandle } from './part-handle';
import { partMetres, type PartEnd, type PartRange } from './part-range';
import { PartScale } from './part-scale';
import { Strip } from './strip';
import { EDGE_PX, pillSpots, pxAt } from './strip-layout';
import { StripLine } from './strip-line';
import { StripMarkLook, StripTick } from './strip-mark';
import type { PlainMark, StripStretch } from './strip-parts';
import { useEndDrag } from './use-end-drag';
import { useWidth } from './use-width';

const ENDS: readonly PartEnd[] = ['from', 'to'];
/** Under this much band, the part's length has no room in it. */
const LENGTH_ROOM_PX = 64;

interface PartStripProps {
  title: string;
  summary: string;
  /** The whole line, in metres, and the part taken of it. */
  totalM: number;
  part: PartRange;
  stretches: readonly StripStretch[];
  /** What stands along the line, to see what the part holds; none is a button here. */
  marks: readonly PlainMark[];
  wordsOf: (metres: number) => string;
  onMove: (end: PartEnd, metres: number) => void;
  /** The part is being used: neither end moves. */
  isLocked: boolean;
}

/** A line with a part taken of it (5459:8983): what is left out pale, a handle on either end. */
export function PartStrip({
  title,
  summary,
  totalM,
  part,
  stretches,
  marks,
  wordsOf,
  onMove,
  isLocked,
}: PartStripProps) {
  const { ref, widthPx } = useWidth<HTMLDivElement>();
  const linePx = Math.max(0, widthPx - 2 * EDGE_PX);
  const px = (metres: number) => pxAt(metres / totalM, widthPx);
  const [from, to] = [px(part.fromM), px(part.toM)];
  const pills = pillSpots(
    marks
      .filter(({ kind }) => kind === 'pill')
      .map(({ key, at, name }) => ({ key, at, words: name })),
    widthPx,
    null,
  );

  const dragOf = useEndDrag({ trackRef: ref, linePx, totalM, part, onMove });

  return (
    <Strip title={title} summary={summary}>
      <div ref={ref} className="relative h-33">
        <span
          aria-hidden
          className="absolute top-3.5 flex h-20 items-end justify-center rounded-xl bg-para-surface-selected pb-0.5 text-sm/5 font-bold text-para-text-action"
          style={{ left: from, width: to - from }}
        >
          {to - from >= LENGTH_ROOM_PX && wordsOf(partMetres(part))}
        </span>
        <StripLine stretches={stretches} linePx={linePx} isPale />
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${widthPx - to}px 0 ${from}px)` }}
        >
          <StripLine stretches={stretches} linePx={linePx} />
        </div>
        <ul aria-hidden>
          {marks.map((mark) => {
            const pill = pills.get(mark.key);
            const left = pxAt(mark.at, widthPx);
            return (
              <li key={mark.key} data-mark={mark.key}>
                {pill && <StripTick left={left} />}
                <span
                  className={pill ? 'absolute top-4' : 'absolute top-13.5 -translate-1/2'}
                  style={{ left: pill ? pill.left : left }}
                >
                  <StripMarkLook mark={mark} pill={pill} />
                </span>
              </li>
            );
          })}
        </ul>
        {ENDS.map((end) => (
          <div
            key={end}
            {...endSlider({ part, end, totalM, wordsOf, where: 'on the strip', isLocked })}
            className="absolute top-13.5 z-1 -translate-1/2 cursor-ew-resize touch-none rounded-full"
            style={{ left: end === 'from' ? from : to }}
            {...dragOf(end)}
          >
            <PartHandle />
          </div>
        ))}
        <PartScale {...{ part, totalM, from, to, widthPx, wordsOf }} />
      </div>
    </Strip>
  );
}
