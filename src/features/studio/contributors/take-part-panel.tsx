import { useId, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { contributionName, exactKilometres } from './contribution-format';
import { NumberGrid } from './number-grid';
import { PanelHeading } from './panel-heading';
import { PANEL_BODY, PANEL_FOOT } from './panel-look';
import { PART_FIELD_LABELS, PartFields } from './part-fields';
import { usePartFields } from './use-part-fields';
import type { TakenPart } from './use-taken-part';
import { PanelNote } from '../common/panel-note';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';
import type { Contribution } from '../data/contributions-read';
import { partMetres } from '../strip/part-range';

interface TakePartPanelProps {
  contribution: Contribution;
  taken: TakenPart;
  /** The ride it is a part of, by name; null where the whole recording is one ride. */
  rideName: string | null;
  /** The strip, on a screen with no room for it along the map's foot. */
  strip: ReactNode;
  isPhone: boolean;
  /** Under the heading, when what it shows could not be read again. */
  notice?: ReactNode;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onUse: () => void;
  onCancel: () => void;
}

/** Taking a part of a recording's ride (the studio's Figma, J5): how long it is, what is in it, and its two ends. */
export function TakePartPanel({
  contribution,
  taken,
  rideName,
  strip,
  isPhone,
  notice,
  isStarting,
  onUse,
  onCancel,
}: TakePartPanelProps) {
  const { part, flags, hintos } = taken;
  const fields = usePartFields(taken);
  const headingId = useId();
  const whyNotId = useId();
  const of = [rideName, contributionName(contribution)].filter(Boolean).join(' · ');
  const length = exactKilometres(partMetres(part));
  // A press that left the field has counted what was typed already; one that did not, as a screen
  // reader's, counts it here, and the next press takes the part it made.
  const handleUse = () => (fields.isTyping ? fields.settle() : onUse());
  return (
    <div role="region" aria-labelledby={headingId} className="flex min-h-0 flex-1 flex-col">
      <SheetBar title="Take a part" detail={`${length} · ${of}`} hasFull />
      <SheetBody>
        <div className={PANEL_BODY}>
          <header className="flex flex-col gap-3">
            <PanelHeading
              id={headingId}
              title="Take a part"
              backLabel="Back to the recording"
              onBack={onCancel}
            />
            <p className="text-sm/5 text-para-text-secondary max-sm:sr-only">{of}</p>
          </header>
          {notice}
          <div aria-live="polite">
            <NumberGrid
              numbers={[
                { label: 'Length', value: length },
                { label: flags === 1 ? 'Stop flagged' : 'Stops flagged', value: String(flags) },
                { label: hintos === 1 ? 'Hinto' : 'Hintos', value: String(hintos) },
              ]}
            />
          </div>
          {strip}
          <PartFields {...fields} />
          <p className="text-sm/5 text-para-text-secondary">
            The ends of a part have no names yet. You name them in the Playground.
          </p>
        </div>
        <footer className={PANEL_FOOT}>
          {fields.wrongEnd && (
            // Over the buttons, where a phone shows it without scrolling to the field.
            <div role="alert" id={whyNotId}>
              <PanelNote tone="warning">
                {PART_FIELD_LABELS[fields.wrongEnd]} is not a distance. Type one, like 2.6, to use
                this part.
              </PanelNote>
            </div>
          )}
          <div className="flex gap-2">
            <div className="flex flex-1 *:flex-1">
              <Button
                variant="primary"
                label={isPhone ? 'Use this part' : `Use this part · ${length}`}
                disabled={isStarting || fields.wrongEnd !== null}
                aria-describedby={fields.wrongEnd ? whyNotId : undefined}
                onClick={handleUse}
              />
            </div>
            <Button variant="secondary" label="Cancel" onClick={onCancel} />
          </div>
        </footer>
      </SheetBody>
    </div>
  );
}
