import type { ReactNode } from 'react';

import { BusIcon } from '@/shared/ui/route-icons';

import { FARE_ROW_ERROR, fareLabel } from './fare-text';
import { RIDE_LABEL } from './ride-choices';
import { SaveRow } from './save-row';
import type { SaveSheet } from './save-sheets';
import type { SaveDetails } from './use-save-details';
import { FlagStopIcon } from '../common/flag-stop-icon';
import fareIcon from '../common/icons/fare-icon.svg';
import { RecordingIcon } from '../common/recording-icon';

interface SaveRowsProps {
  saveDetails: SaveDetails;
  stopCount: number;
  onOpen: (sheet: SaveSheet) => void;
}

/** What may be said of the ride, a row each (3a, 5449:7739): all of it optional. */
export function SaveRows({ saveDetails, stopCount, onOpen }: SaveRowsProps) {
  const { details, names, hasFilledNames } = saveDetails;
  return (
    <ul className="flex flex-col divide-y divide-border-secondary overflow-hidden rounded-2xl border border-border-secondary">
      <SaveRow
        icon={<RecordingIcon name="route" className="size-full" />}
        title={namesTitle(names.start.trim(), names.end.trim())}
        hint={namesHint(names, hasFilledNames)}
        onOpen={() => onOpen('names')}
      />
      <SaveRow
        icon={<BusIcon />}
        title="What did you ride?"
        value={details.rideKind ? RIDE_LABEL[details.rideKind] : undefined}
        onOpen={() => onOpen('ride')}
      />
      <SaveRow
        icon={<img src={fareIcon} alt="" />}
        title="Fare"
        problem={saveDetails.isFareUnread ? FARE_ROW_ERROR : undefined}
        value={details.farePhp === undefined ? undefined : fareLabel(details.farePhp)}
        onOpen={() => onOpen('fare')}
      />
      <SaveRow
        icon={<FlagStopIcon />}
        title="Flagged stops"
        value={stopCount === 0 ? 'None' : String(stopCount)}
        onOpen={stopCount === 0 ? undefined : () => onOpen('stops')}
      />
      <SaveRow
        icon={<RecordingIcon name="description" className="size-full" />}
        title="Description"
        value={details.description.trim() || undefined}
        onOpen={() => onOpen('description')}
      />
    </ul>
  );
}

/** Both ends' names with an arrow between them; one alone says which end it is. */
function namesTitle(start: string, end: string): ReactNode {
  if (start && end) {
    return (
      <>
        {start} <span aria-hidden>→</span>
        <span className="sr-only">to</span> {end}
      </>
    );
  }
  if (start) return `From ${start}`;
  if (end) return `To ${end}`;
  return 'Start and end';
}

function namesHint(names: SaveDetails['names'], hasFilledNames: boolean): string | undefined {
  if (hasFilledNames) return 'From the nearest hotspots. Tap to change.';
  return names.start.trim() || names.end.trim() ? 'Tap to change.' : undefined;
}
