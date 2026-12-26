import { cn } from '@/shared/utils/cn';

import { PlaceNames } from './place-names';
import { Strip } from './strip';
import { pxAt } from './strip-layout';
import { StripLine } from './strip-line';
import { StripMarkLook } from './strip-mark';
import type { StripMark, StripStretch } from './strip-parts';
import { labelSpots } from './strip-words';
import { useWidth } from './use-width';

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
 * A line from start to end with everything along it (the studio's Figma, J4), each a button that
 * opens its card. It is given stretches and marks by their share of the whole, and knows nothing
 * else of them.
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
  const said = stretches.filter(({ label }) => label !== '');
  const labels = labelSpots(said, widthPx);
  const pointed = marks.find(({ key }) => key === pointedKey);

  return (
    <Strip title={title} summary={summary}>
      <ul className="sr-only">
        {said.map(({ key, label }) => (
          <li key={key}>{label}</li>
        ))}
      </ul>
      <div ref={ref} className="relative h-27">
        <StripLine stretches={stretches} />
        {said.map(({ key, look }) => {
          const spot = labels.get(key);
          return (
            spot && (
              <span
                key={key}
                aria-hidden
                className={cn(
                  'absolute top-2.5 -translate-x-1/2 text-xs/4 font-medium whitespace-nowrap',
                  look === 'gap' ? 'text-para-text-danger' : 'text-para-text-secondary',
                )}
                style={{ left: spot.middle }}
              >
                {spot.words}
              </span>
            )
          );
        })}
        {pointed && (
          <span
            aria-hidden
            data-testid="strip-lit"
            className="absolute top-12.5 z-2 size-10 -translate-1/2 rounded-full border-3 border-parabrand-600 bg-para-surface-selected"
            style={{ left: pxAt(pointed.at, widthPx) }}
          />
        )}
        <ol>
          {marks.map(({ key, at, icon, label }) => (
            <li key={key}>
              <button
                type="button"
                data-mark={key}
                aria-label={label}
                aria-expanded={key === openKey}
                className={cn(
                  'absolute top-12.5 -translate-1/2 rounded-full',
                  key === pointedKey ? 'z-3' : 'z-1',
                )}
                style={{ left: pxAt(at, widthPx) }}
                onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(key, 'mouse')}
                onPointerLeave={(event) => event.pointerType === 'mouse' && onPoint(null, 'mouse')}
                onFocus={() => onPoint(key, 'focus')}
                onBlur={() => onPoint(null, 'focus')}
                onClick={(event) => onOpen(key, event.detail === 0)}
              >
                <StripMarkLook icon={icon} />
              </button>
            </li>
          ))}
        </ol>
        <PlaceNames marks={marks} widthPx={widthPx} pointedKey={pointedKey} />
      </div>
    </Strip>
  );
}
