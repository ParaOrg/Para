import { useMemo, useState } from 'react';

import type { MapChoicesProps } from './map-choices';
import { ON_THE_MAP_AT_FIRST, WITH_OPENED_AT_FIRST, type OnTheMap } from './on-the-map';
import type { RecordingPin } from './opened-data';
import { useListedPins } from './use-listed-pins';
import type { OpenedRecordingState } from './use-opened-recording';
import type { Contribution } from '../data/contributions-read';

interface OnTheMapState {
  shown: OnTheMap;
  /** The pins to draw: the opened recording's, or the listed ones' asked for. */
  pins: readonly RecordingPin[];
  /** What the card On the map, or a phone's sheet, reads and changes. */
  choices: MapChoicesProps;
}

/**
 * What the map shows of the recordings listed, or of the one opened: its own hintos and stops have
 * switches of their own, on at first, as an opened recording is looked at whole.
 */
export function useOnTheMap(
  rows: readonly Contribution[],
  { opened, pins: openedPins }: Pick<OpenedRecordingState, 'opened' | 'pins'>,
): OnTheMapState {
  const [ofListed, setOfListed] = useState(ON_THE_MAP_AT_FIRST);
  const [ofOpened, setOfOpened] = useState(WITH_OPENED_AT_FIRST);
  const listed = useListedPins(rows, ofListed);
  // Memoized: the map draws the pins again whenever they are not the same ones.
  const ownPins = useMemo(
    () =>
      openedPins.filter(
        ({ kind }) => (kind !== 'hinto' || ofOpened.hintos) && (kind !== 'flag' || ofOpened.flags),
      ),
    [openedPins, ofOpened],
  );
  const shown = opened ? { ...ofListed, ...ofOpened } : ofListed;
  const handleChange = (id: keyof OnTheMap, isShown: boolean) => {
    if (opened && (id === 'hintos' || id === 'flags'))
      setOfOpened((now) => ({ ...now, [id]: isShown }));
    else setOfListed((now) => ({ ...now, [id]: isShown }));
  };
  return {
    shown,
    pins: opened ? ownPins : listed.pins,
    choices: {
      shown,
      onChange: handleChange,
      isReading: !opened && listed.isReading,
      hasFailed: !opened && listed.hasFailed,
      onRetry: listed.retry,
    },
  };
}
