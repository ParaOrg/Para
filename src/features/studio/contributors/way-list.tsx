import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { canDrawHintuan, isMark, type WayPoint } from './along-the-way';
import { PANEL_HEADING } from './panel-look';
import { WayMark } from './way-mark';
import { wayWords, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';

interface WayListProps {
  contribution: Contribution;
  way: readonly WayPoint[];
  placeOf: PlaceOf;
  /** The one pointed at on the strip or the map, or whose card is open. */
  litKey: string | null;
  isStarting: boolean;
  /**
   * Draw a hintuan here, on a hinto or a stop flagged while riding. Absent where the strip has each
   * one's card, which says it.
   */
  onDrawHintuan?: (point: WayPoint) => void;
}

/** The stops flagged and the hintos of a recording, by time (the studio's Figma, J3): its pins as text. */
export function WayList({
  contribution: c,
  way,
  placeOf,
  litKey,
  isStarting,
  onDrawHintuan,
}: WayListProps) {
  const headingId = useId();
  const listed = way.filter(isMark);
  if (listed.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1">
      <h3 id={headingId} className={PANEL_HEADING}>
        Flags and hintos
      </h3>
      <ol aria-labelledby={headingId} className="-mx-2 flex flex-col">
        {listed.map((point) => {
          const { title, detail } = wayWords(c, point, placeOf);
          return (
            <li
              key={point.key}
              className={cn(
                'flex gap-3 rounded-xl px-2 py-2',
                point.key === litKey && 'bg-para-surface-selected',
              )}
            >
              <span aria-hidden className="size-6.5 shrink-0">
                <WayMark kind={point.kind} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm/5 font-semibold wrap-break-word text-para-text-primary">
                  {title}
                </p>
                <p className="text-sm/5 wrap-break-word text-para-text-secondary">{detail}</p>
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
    </section>
  );
}
