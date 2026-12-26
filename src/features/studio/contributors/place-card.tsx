import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { canDrawHintuan } from './along-the-way';
import type { PlaceProps } from './place-props';
import { placeWords } from './place-words';
import { WayMark } from './way-mark';
import { CardHeading } from '../drawing/card-heading';

/**
 * One place along a recording (the studio's Figma, J6): where, when, what its contributor noted, and
 * a hintuan there.
 */
export function PlaceCard({
  contribution,
  place,
  placeOf,
  alongM,
  isStarting,
  onDrawHintuan,
  onClose,
}: PlaceProps) {
  const headingId = useId();
  const { title, facts, note } = placeWords(contribution, place, placeOf, alongM);
  return (
    <div
      role="group"
      aria-labelledby={headingId}
      data-testid="place-card"
      className="flex flex-col gap-3 p-4 font-sn-pro"
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="size-8 shrink-0">
          <WayMark kind={place.kind} />
        </span>
        <div className="min-w-0 flex-1">
          <CardHeading id={headingId} title={title} detail={facts} onClose={onClose} />
        </div>
      </div>
      {note !== null && (
        <p className="max-h-30 overflow-y-auto text-sm/5 wrap-break-word text-para-text-primary">
          {note}
        </p>
      )}
      {canDrawHintuan(place) && (
        <div className="flex flex-col">
          <Button
            variant="primary"
            size="small"
            label="Draw a hintuan here"
            disabled={isStarting}
            onClick={() => onDrawHintuan(place)}
          />
        </div>
      )}
    </div>
  );
}
