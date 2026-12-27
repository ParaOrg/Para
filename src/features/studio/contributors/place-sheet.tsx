import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { canDrawHintuan } from './along-the-way';
import { PanelHeading } from './panel-heading';
import { PANEL_BODY, PANEL_FOOT } from './panel-look';
import type { PlaceProps } from './place-props';
import { placeWords } from './place-words';
import { usePlaceFocus } from './use-place-focus';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';

/** One place along a recording on a phone (the studio's Figma, J6): the sheet itself becomes it. */
export function PlaceSheet({
  contribution,
  place,
  placeOf,
  alongM,
  isStarting,
  onDrawHintuan,
  onClose,
}: PlaceProps) {
  const headingId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  usePlaceFocus(sheetRef, place.key);
  const { title, facts, note } = placeWords(contribution, place, placeOf, alongM);
  return (
    <div
      ref={sheetRef}
      role="group"
      aria-labelledby={headingId}
      data-testid="place-card"
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetBar title={title} detail={facts} />
      <SheetBody>
        <div className={PANEL_BODY}>
          <PanelHeading
            id={headingId}
            title={title}
            backLabel="Back to the recording"
            onBack={onClose}
          />
          <p className="text-sm/5 text-para-text-secondary">{facts}</p>
          {note !== null && (
            <p className="text-base/6 wrap-break-word text-para-text-primary">{note}</p>
          )}
        </div>
        {canDrawHintuan(place) && (
          <div className={PANEL_FOOT}>
            <Button
              variant="primary"
              label="Draw a hintuan here"
              disabled={isStarting}
              onClick={() => onDrawHintuan(place)}
            />
          </div>
        )}
      </SheetBody>
    </div>
  );
}
