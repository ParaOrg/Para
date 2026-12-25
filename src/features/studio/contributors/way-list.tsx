import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { canDrawHintuan, type WayPoint } from './along-the-way';
import { WayMark } from './way-mark';
import { wayWords, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';

const RAIL = { walk: 'bg-map-trail-lakad', ride: 'bg-map-trail-sakay' } as const;

interface WayListProps {
  contribution: Contribution;
  way: readonly WayPoint[];
  placeOf: PlaceOf;
  isStarting: boolean;
  /**
   * Draw a hintuan here, on a hinto or a stop flagged while riding. Absent where the strip has each
   * one's card, which says it (5457:8892).
   */
  onDrawHintuan?: (point: WayPoint) => void;
}

/**
 * Everything along a recording, by time: its start, the stops flagged, its hintos and its end, on
 * a rail in the colour of how the contributor moved. It is the map's pins as text.
 */
export function WayList({
  contribution: c,
  way,
  placeOf,
  isStarting,
  onDrawHintuan,
}: WayListProps) {
  return (
    <ol aria-label="Along the way" className="flex flex-col">
      {way.map((point, i) => {
        const { title, detail } = wayWords(c, point, placeOf);
        return (
          <li key={point.key} className="relative flex min-h-13 gap-3 last:min-h-0">
            {i < way.length - 1 && (
              <span
                aria-hidden
                className={cn('absolute top-3 -bottom-3 left-2.5 w-0.75', RAIL[point.mode])}
              />
            )}
            <span aria-hidden className="relative size-6 shrink-0">
              <WayMark kind={point.kind} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5 pb-2.5">
              <p className="text-sm/5 font-semibold wrap-break-word text-text-primary">{title}</p>
              <p className="text-sm/5 wrap-break-word text-text-tertiary">{detail}</p>
              {onDrawHintuan && canDrawHintuan(point) && (
                <div className="-ml-3">
                  <Button
                    variant="plain"
                    size="small"
                    label="Draw a hintuan here"
                    aria-label={`Draw a hintuan here: ${title}, ${detail}`}
                    disabled={isStarting}
                    onClick={() => onDrawHintuan(point)}
                  />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
