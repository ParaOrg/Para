import { cn } from '@/shared/utils/cn';

import { Strip } from './strip';
import { nameSpots, NAME_PX, pillSpots, pxAt, EDGE_PX } from './strip-layout';
import { StripLine } from './strip-line';
import { StripMarkLook, StripTick } from './strip-mark';
import type { StripMark, StripStretch } from './strip-parts';
import { labelSpots } from './strip-words';
import { useWidth } from './use-width';

const NAME_SIDE = { start: 'text-left', middle: 'text-center', end: 'text-right' } as const;

interface PlacesStripProps {
  title: string;
  summary: string;
  stretches: readonly StripStretch[];
  marks: readonly StripMark[];
  /** The place pointed at, here or elsewhere; null for none. */
  pointedKey: string | null;
  /** The place whose card is open. */
  openKey: string | null;
  /** Pointed at with a mouse or reached with the keyboard; null once it is not. */
  onPoint: (key: string | null, by: 'mouse' | 'focus') => void;
  /** Pressed; by the keyboard, its card takes the focus. */
  onOpen: (key: string, isByKeyboard: boolean) => void;
}

/**
 * A line from start to end with everything along it (5457:8892), each a button that opens its card.
 * It is given stretches and marks by their share of the whole, and knows nothing else of them.
 */
export function PlacesStrip({
  title,
  summary,
  stretches,
  marks,
  pointedKey,
  openKey,
  onPoint,
  onOpen,
}: PlacesStripProps) {
  const { ref, widthPx } = useWidth<HTMLDivElement>();
  const wordsOf = ({ key, at, name }: StripMark) => ({ key, at, words: name });
  const names = nameSpots(
    marks.filter(({ kind }) => kind === 'pin').map(wordsOf),
    widthPx,
    pointedKey,
  );
  const pills = pillSpots(
    marks.filter(({ kind }) => kind === 'pill').map(wordsOf),
    widthPx,
    pointedKey,
  );
  const said = stretches.filter(({ label }) => label !== '');
  // What is not known comes first where there is not room for every label.
  const labels = labelSpots(
    [...said].sort((a, b) => Number(b.look === 'gap') - Number(a.look === 'gap')),
    pills,
    widthPx,
  );
  const pointed = marks.find(({ key }) => key === pointedKey);

  return (
    <Strip title={title} summary={summary}>
      <ul className="sr-only">
        {said.map(({ key, label }) => (
          <li key={key}>{label}</li>
        ))}
      </ul>
      <div ref={ref} className="relative h-33">
        {pointed && (
          <span
            aria-hidden
            data-testid="strip-band"
            className="absolute top-0 h-30.5 w-26 -translate-x-1/2 rounded-xl bg-para-surface-selected"
            style={{ left: pxAt(pointed.at, widthPx) }}
          />
        )}
        <StripLine stretches={stretches} linePx={Math.max(0, widthPx - 2 * EDGE_PX)} />
        {said.map(({ key, label }) => {
          const middle = labels.get(key);
          return (
            middle !== undefined && (
              <span
                key={key}
                aria-hidden
                className="absolute top-5 -translate-x-1/2 text-xs/4 font-medium whitespace-nowrap text-text-secondary"
                style={{ left: middle }}
              >
                {label}
              </span>
            )
          );
        })}
        <ol>
          {marks.map((mark) => {
            const { key, at } = mark;
            const pill = pills.get(key);
            const name = names.get(key);
            const isPointed = key === pointedKey;
            return (
              <li key={key}>
                {pill && <StripTick left={pxAt(at, widthPx)} />}
                <button
                  type="button"
                  data-mark={key}
                  aria-label={mark.label}
                  aria-expanded={key === openKey}
                  className={cn(
                    'absolute rounded-full',
                    pill ? 'top-4' : 'top-13.5 -translate-1/2',
                    isPointed ? 'z-2' : !pill && 'z-1',
                  )}
                  style={{ left: pill ? pill.left : pxAt(at, widthPx) }}
                  onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(key, 'mouse')}
                  onPointerLeave={(event) =>
                    event.pointerType === 'mouse' && onPoint(null, 'mouse')
                  }
                  onFocus={() => onPoint(key, 'focus')}
                  onBlur={() => onPoint(null, 'focus')}
                  onClick={(event) => onOpen(key, event.detail === 0)}
                >
                  <StripMarkLook mark={mark} pill={pill} />
                </button>
                {name && (
                  <span
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute top-19 flex max-w-full flex-col text-xs/4',
                      NAME_SIDE[name.side],
                    )}
                    style={{ left: name.left, width: NAME_PX }}
                  >
                    <span className="truncate font-semibold text-text-primary">{mark.name}</span>
                    <span className="text-text-tertiary">{mark.detail}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </Strip>
  );
}
