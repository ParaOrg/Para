import { useId, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { IconButton } from '@/design-system/primitives/icon-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { InformationIcon } from '@/shared/ui/route-icons';

import { exactKilometres, kilometres } from './contribution-format';
import { NumberGrid } from './number-grid';
import { PartFields } from './part-fields';
import { RecordingName } from './recording-name';
import type { TakenPart } from './use-taken-part';
import type { Contribution } from '../data/contributions-read';
import { partMetres } from '../strip/part-range';

interface TakePartPanelProps {
  contribution: Contribution;
  taken: TakenPart;
  /** The ride it is a part of, by name; null where the whole recording is one ride. */
  rideName: string | null;
  /** The strip, on a screen with no room for it along the map's foot. */
  strip: ReactNode;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onUse: () => void;
  onCancel: () => void;
}

/** Taking a part of a recording's ride (5459:8983): how long it is, what is in it, and its two ends. */
export function TakePartPanel({
  contribution,
  taken: { part, move, totalM, flags, hintos },
  rideName,
  strip,
  isStarting,
  onUse,
  onCancel,
}: TakePartPanelProps) {
  const headingId = useId();
  const headingRef = useFocusHeading();
  const length = exactKilometres(partMetres(part));
  const ride = [rideName, kilometres(totalM)].filter(Boolean).join(', ');
  return (
    <div role="region" aria-labelledby={headingId} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <header className="flex flex-col gap-3.5">
          <div className="flex items-start gap-2">
            <IconButton
              variant="plain"
              size="small"
              icon={<ArrowLeftIcon />}
              label="Back to the recording"
              tooltip="bottom"
              onClick={onCancel}
            />
            <h2
              ref={headingRef}
              id={headingId}
              tabIndex={-1}
              className="pt-0.5 text-xl/7 font-bold text-text-primary outline-none"
            >
              Take a part
            </h2>
          </div>
          <p className="text-sm/5 text-text-secondary">
            <RecordingName contribution={contribution} /> · {ride}
          </p>
        </header>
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
        <PartFields part={part} totalM={totalM} onMove={move} />
        <p className="flex gap-2.5 text-sm/5 text-text-secondary">
          <span aria-hidden className="size-5 shrink-0 text-text-primary *:size-full">
            <InformationIcon />
          </span>
          The ends of a part have no names yet. You name them in the Playground.
        </p>
      </div>
      <footer className="flex shrink-0 gap-2 bg-bg-surface px-4 pt-2 pb-4 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex flex-1 *:flex-1">
          <Button
            variant="primary"
            size="small"
            label={`Use this part · ${length}`}
            disabled={isStarting}
            onClick={onUse}
          />
        </div>
        <Button variant="secondary" size="small" label="Cancel" onClick={onCancel} />
      </footer>
    </div>
  );
}
