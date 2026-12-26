import { isCutAtLimit } from './along-the-way';
import {
  contributionName,
  duration,
  isRideSaid,
  kilometres,
  manilaTime,
  namedEnds,
  vehicleName,
} from './contribution-format';
import { stateOf } from './recording-state';
import { RecordingStatePill } from './recording-state-pill';
import { VehicleTile } from './vehicle-tile';
import type { Contribution } from '../data/contributions-read';

const factsOf = (c: Contribution): string =>
  [
    isRideSaid(c.vehicle) ? vehicleName(c.vehicle) : 'Ride not said',
    kilometres(c.distanceM),
    duration(c.endedAt - c.startedAt),
    isCutAtLimit(c) && 'cut',
  ]
    .filter(Boolean)
    .join(' · ');

/** When it was, unless that is its name, and which phone sent it, where its state leaves room. */
const sentOf = (c: Contribution, isPhoneSaid: boolean): string =>
  [
    namedEnds(c).length > 0 && manilaTime(c.startedAt),
    isPhoneSaid && c.phoneCode !== null && `Phone ${c.phoneCode}`,
  ]
    .filter(Boolean)
    .join(' · ');

interface ContributionRowProps {
  contribution: Contribution;
  /** Waiting or used is said on the row; a view of one of them alone has said it already. */
  isStateSaid: boolean;
  onOpen: (id: string) => void;
  /** Its row pointed at or focused, for its line on the map; null once it is not. */
  onPoint: (id: string | null) => void;
}

/** One recording in the list (the studio's Figma, J1): its two ends, its facts, when, and its phone. */
export function ContributionRow({
  contribution: c,
  isStateSaid,
  onOpen,
  onPoint,
}: ContributionRowProps) {
  const handlePoint = () => onPoint(c.id);
  const handleLeave = () => onPoint(null);
  return (
    <button
      type="button"
      data-recording={c.id}
      onClick={() => onOpen(c.id)}
      onPointerEnter={handlePoint}
      onPointerLeave={handleLeave}
      onFocus={handlePoint}
      onBlur={handleLeave}
      className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left -outline-offset-2 hover:bg-para-surface-hover focus-visible:bg-para-surface-hover"
    >
      <VehicleTile vehicle={c.vehicle} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base/6 font-medium wrap-break-word text-para-text-primary">
          {contributionName(c)}
        </span>
        <span className="text-sm/5 text-para-text-secondary">{factsOf(c)}</span>
        <span className="text-sm/5 text-para-text-secondary empty:hidden">
          {sentOf(c, !isStateSaid)}
        </span>
      </span>
      {(isStateSaid || c.hiddenAt !== null) && (
        <RecordingStatePill state={c.hiddenAt === null ? stateOf(c) : 'hidden'} />
      )}
    </button>
  );
}
