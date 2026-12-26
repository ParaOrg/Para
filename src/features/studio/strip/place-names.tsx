import { cn } from '@/shared/utils/cn';

import { NAME_PX, nameSpots } from './strip-layout';
import type { StripMark } from './strip-parts';

const NAME_SIDE = { start: 'text-left', middle: 'text-center', end: 'text-right' } as const;

interface PlaceNamesProps {
  marks: readonly StripMark[];
  widthPx: number;
  /** The place pointed at, whose name always shows; null for none. */
  pointedKey: string | null;
}

/** The names under the strip's marks, with when, where there is room for them. */
export function PlaceNames({ marks, widthPx, pointedKey }: PlaceNamesProps) {
  const spots = nameSpots(
    marks.map(({ key, at, name }) => ({ key, at, words: name })),
    widthPx,
    pointedKey,
  );
  return marks.map(({ key, name, detail }) => {
    const spot = spots.get(key);
    return (
      spot && (
        <span
          key={key}
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-17.5 flex max-w-full flex-col text-xs/4 font-medium',
            NAME_SIDE[spot.side],
          )}
          style={{ left: spot.left, width: NAME_PX }}
        >
          <span className="truncate text-para-text-primary">{name}</span>
          <span className="text-para-text-secondary">{detail}</span>
        </span>
      )
    );
  });
}
