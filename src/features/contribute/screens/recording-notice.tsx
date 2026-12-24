import { useState } from 'react';

import { AmberNotice } from './amber-notice';
import { PromptCard } from './prompt-card';
import type { PageProblem } from '../notices/page-problem';

export interface RecordingNoticeProps {
  /** Half an hour is left of the longest a recording may be. */
  isLimitNear: boolean;
  /** The phone's position is not coming in: what happened, and what to do. */
  locationProblem: PageProblem | null;
  /** Moving as a vehicle does while on Lakad. */
  isSakayAsked: boolean;
  onStayOnLakad: () => void;
  onSwitchToSakay: () => void;
  onFinish: () => void;
  /** A question was answered with the recording going on: its buttons, and the focus on one, are gone. */
  onAnswered: () => void;
  /** Something else stands in its place for now: kept mounted, so an answer given holds. */
  isStoodAside?: boolean;
}

/**
 * What stands over the recording card, one at a time so the map keeps its room: half an hour left
 * (2b), then no location (1f), then "Switch to Sakay?" (2a). Read out as it comes.
 */
export function RecordingNotice({ isStoodAside = false, ...props }: RecordingNoticeProps) {
  return (
    <div role="status" hidden={isStoodAside} className="empty:hidden">
      <NoticeShown {...props} />
    </div>
  );
}

function NoticeShown({
  isLimitNear,
  locationProblem,
  isSakayAsked,
  onStayOnLakad,
  onSwitchToSakay,
  onFinish,
  onAnswered,
}: Omit<RecordingNoticeProps, 'isStoodAside'>) {
  // Keep going: not asked again while this screen stands.
  const [isKeptGoing, setIsKeptGoing] = useState(false);
  const handleKeepGoing = () => {
    setIsKeptGoing(true);
    onAnswered();
  };
  const handleStay = () => {
    onStayOnLakad();
    onAnswered();
  };
  const handleSwitch = () => {
    onSwitchToSakay();
    onAnswered();
  };
  if (isLimitNear && !isKeptGoing) {
    return (
      <PromptCard
        kind="limit"
        title="30 minutes left"
        body="One recording can be 6 hours long. At 6 hours it stops and goes to Save."
        stay={{ label: 'Keep going', onPick: handleKeepGoing }}
        go={{ label: 'Finish now', onPick: onFinish }}
      />
    );
  }
  if (locationProblem) {
    return (
      <AmberNotice
        place="map"
        icon="noLocation"
        title={locationProblem.title}
        body={locationProblem.body}
      />
    );
  }
  if (isSakayAsked) {
    return (
      <PromptCard
        kind="sakay"
        title="Switch to Sakay?"
        body="You’re moving faster than walking."
        stay={{ label: 'Stay on Lakad', onPick: handleStay }}
        go={{ label: 'Switch to Sakay', onPick: handleSwitch }}
      />
    );
  }
  return null;
}
