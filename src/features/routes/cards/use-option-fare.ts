import { useEffect, useState } from 'react';

import { optionFare, type OptionStops } from './option-fare';
import { prefetchTripDetail } from './trip-detail';
import type { Fare } from './trip-fare';
import type { LineStringGeoJSON } from '../model/geojson-schema';
import type { OneRideOption } from '../model/one-ride-options';
import { RefusedRead } from '../published/refused';

/** Reads a direction's full line: null for one with none, and it throws when it cannot (fetchLine). */
export type LoadLine = (directionId: string) => Promise<LineStringGeoJSON | null>;

/** The ride an option is, whichever search found it: its direction and its two hintuans. */
const rideKey = ({ direction, boardAt, getOffAt }: OneRideOption): string =>
  `${direction.id} ${boardAt.id} ${getOffAt.id}`;

/**
 * An option's fare once its direction's full line is read; undefined until then, and while the
 * line fails, asked for again when the connection returns: a blank, never a guess from the
 * overview. The published map's read, so in an effect. A trip's body is asked for with it: it
 * brings what a ride to a hintuan beside the line is measured by (trip-detail.tsx), without which
 * the trip could say another fare. Kept by its ride, not by the option's object: each full line the
 * map reads makes the options anew, the same rides.
 */
export function useOptionFare(
  option: OneRideOption,
  { hotspots, hotspotsAlong }: OptionStops,
  loadLine: LoadLine,
): Fare | undefined {
  const [priced, setPriced] = useState<{ key: string; fare: Fare | undefined }>();
  useEffect(() => {
    let isGone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () => {
      Promise.all([loadLine(option.direction.id), prefetchTripDetail()])
        .then(([line]) => {
          if (isGone || !line) return;
          setPriced({
            key: rideKey(option),
            fare: optionFare(option, line, { hotspots, hotspotsAlong }),
          });
        })
        .catch((error: unknown) => {
          console.warn('A way’s fare is left blank: its full line could not be read.', error);
          if (isGone) return;
          if (error instanceof RefusedRead) timer = setTimeout(ask, error.waitMs);
          else window.addEventListener('online', ask, { once: true });
        });
    };
    ask();
    return () => {
      isGone = true;
      clearTimeout(timer);
      window.removeEventListener('online', ask);
    };
  }, [option, hotspots, hotspotsAlong, loadLine]);
  return priced?.key === rideKey(option) ? priced.fare : undefined;
}
