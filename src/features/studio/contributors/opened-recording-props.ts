import type { ReactNode } from 'react';

import type { ContributionStart } from './actions/contribution-start';
import type { WayPoint } from './along-the-way';
import type { ContributorsNotice } from './contributors-notice';
import type { OpenedRecordingState } from './use-opened-recording';
import type { Contribution } from '../data/contributions-read';

export interface OpenedRecordingProps {
  contribution: Contribution;
  recording: Pick<
    OpenedRecordingState,
    | 'detail'
    | 'isAvailable'
    | 'isReading'
    | 'hasFailed'
    | 'retry'
    | 'stretches'
    | 'way'
    | 'placeOf'
    | 'highlightedPiece'
    | 'highlight'
  >;
  /** The strip, on a screen with no room for it along the map's foot. */
  strip?: ReactNode;
  isPhone: boolean;
  /** Under the name, when what it shows could not be read again. */
  notice?: ReactNode;
  /** What along it is pointed at on the strip or the map. */
  litKey: string | null;
  /** Whether hidden recordings are listed: hiding one then leaves it open. */
  showHidden: boolean;
  /** The database is being asked whether the recording may still be drawn from. */
  isStarting: boolean;
  onStart: (start: ContributionStart) => void;
  /** From a row along the way, where there is no strip to open its card from. */
  onDrawHintuan?: (place: WayPoint) => void;
  onTakePart: () => void;
  onClose: () => void;
  onNotice: (notice: ContributorsNotice) => void;
}
