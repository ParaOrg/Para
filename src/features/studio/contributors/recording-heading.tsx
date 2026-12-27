import type { ReactNode } from 'react';

import {
  contributionName,
  isRideSaid,
  manilaDate,
  pesos,
  vehicleName,
} from './contribution-format';
import { PanelHeading } from './panel-heading';
import { stateOf } from './recording-state';
import { RecordingStatePill } from './recording-state-pill';
import type { Contribution } from '../data/contributions-read';

interface RecordingHeadingProps {
  headingId: string;
  contribution: Contribution;
  onBack: () => void;
  /** The ⋮ and what it holds. */
  menu: ReactNode;
}

/** The opened recording's top (the studio's Figma, J3): the way back, its name, its menu, its state. */
export function RecordingHeading({
  headingId,
  contribution: c,
  onBack,
  menu,
}: RecordingHeadingProps) {
  const facts = [
    isRideSaid(c.vehicle) ? vehicleName(c.vehicle) : 'Ride not said',
    c.farePhp !== null && pesos(c.farePhp),
    manilaDate(c.startedAt),
  ].filter(Boolean);
  return (
    <header className="flex flex-col gap-4">
      <PanelHeading
        id={headingId}
        title={contributionName(c)}
        backLabel="Back to the recordings"
        onBack={onBack}
      >
        {menu}
      </PanelHeading>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm/5 text-para-text-secondary">{facts.join(' · ')}</p>
        <RecordingStatePill state={stateOf(c)} />
      </div>
    </header>
  );
}
