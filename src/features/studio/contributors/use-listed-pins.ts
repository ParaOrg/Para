import { useMemo } from 'react';

import { minutes } from './contribution-format';
import type { OnTheMap } from './on-the-map';
import { flagPins, type RecordingPin } from './opened-data';
import type { Contribution } from '../data/contributions-read';
import {
  useListedFlagsQuery,
  useListedHintosQuery,
  useRefusedIds,
} from '../data/use-contributions-query';

/**
 * The hintos and the flagged stops of every recording listed, as pins, each read only once it is
 * asked for on the map. Those of a recording no longer available are never asked for.
 */
export function useListedPins(rows: readonly Contribution[], shown: OnTheMap) {
  const refused = useRefusedIds();
  const ids = useMemo(
    () =>
      rows.filter((c) => c.consentWithdrawnAt === null && !refused.includes(c.id)).map((c) => c.id),
    [rows, refused],
  );
  const hintos = useListedHintosQuery(ids, shown.hintos && ids.length > 0);
  const flags = useListedFlagsQuery(ids, shown.flags && ids.length > 0);
  const hintosRead = shown.hintos ? hintos.data : undefined;
  const flagsRead = shown.flags ? flags.data : undefined;
  // Memoized: the map draws the pins again whenever they are not the same ones.
  const pins = useMemo(
    (): RecordingPin[] => [
      ...(hintosRead ?? []).map(({ at, seconds }): RecordingPin => ({
        kind: 'hinto',
        at,
        words: minutes(seconds),
        seconds,
      })),
      ...(flagsRead ?? []).flatMap(flagPins),
    ],
    [hintosRead, flagsRead],
  );
  const asked = [...(shown.hintos ? [hintos] : []), ...(shown.flags ? [flags] : [])];
  return {
    pins,
    isReading: asked.some((read) => read.isFetching),
    hasFailed: asked.some((read) => read.isError),
    retry: () => {
      for (const read of asked) if (read.isError) void read.refetch();
    },
  };
}
