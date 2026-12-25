import type { ReactNode } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';

import { manilaDate, manilaTime, pesos, vehicleName } from './contribution-format';
import { RecordingName } from './recording-name';
import { RecordingStatePill } from './recording-state-pill';
import type { Contribution } from '../data/contributions-read';

interface RecordingHeadingProps {
  headingId: string;
  contribution: Contribution;
  onBack: () => void;
  /** The ⋮ and what it holds. */
  menu: ReactNode;
}

/** The opened recording's top (5455:8547): back to the list, its name, its menu, and what it was. */
export function RecordingHeading({
  headingId,
  contribution: c,
  onBack,
  menu,
}: RecordingHeadingProps) {
  const headingRef = useFocusHeading();
  const facts = [
    vehicleName(c.vehicle),
    c.farePhp !== null && pesos(c.farePhp),
    manilaDate(c.startedAt),
  ].filter(Boolean);
  return (
    <header className="flex flex-col gap-3.5">
      <div className="flex items-start gap-2">
        <IconButton
          variant="plain"
          size="small"
          icon={<ArrowLeftIcon />}
          label="Back to the recordings"
          tooltip="bottom"
          onClick={onBack}
        />
        <h2
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="min-w-0 flex-1 pt-0.5 text-xl/7 font-bold wrap-break-word text-text-primary outline-none"
        >
          <RecordingName contribution={c} />
        </h2>
        {menu}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm/5 text-text-secondary">{facts.join(' · ')}</p>
        <RecordingStatePill contribution={c} />
      </div>
      {c.hiddenAt !== null && (
        <p className="text-sm/5 text-text-secondary">
          Hidden {manilaTime(c.hiddenAt)}
          {c.hiddenNote && `: ${c.hiddenNote}`}
        </p>
      )}
    </header>
  );
}
