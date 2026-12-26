import type { ComponentType } from 'react';

import type { OnTheMap } from './on-the-map';
import { FlagIcon, PauseIcon, RecordIcon, RoutesIcon } from './recording-icons';

/** What the map shows of the recordings and of Para, in the order it is asked for. */
export const MAP_CHOICES: readonly {
  id: keyof OnTheMap;
  label: string;
  Icon: ComponentType;
}[] = [
  { id: 'recordings', label: 'Recordings', Icon: RecordIcon },
  { id: 'hintos', label: 'Hintos', Icon: PauseIcon },
  { id: 'flags', label: 'Flagged stops', Icon: FlagIcon },
  { id: 'routes', label: 'Routes on the map', Icon: RoutesIcon },
];

/** What decides what the map shows, wherever it is asked: a card over the map, or a phone's sheet. */
export interface MapChoicesProps {
  shown: OnTheMap;
  onChange: (id: keyof OnTheMap, isShown: boolean) => void;
  /** The hintos or the stops asked for are being read. */
  isReading: boolean;
  /** Some of them could not be. */
  hasFailed: boolean;
  onRetry: () => void;
}
