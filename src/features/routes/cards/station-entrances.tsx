import { useId } from 'react';

import { EntranceSign } from './entrance-sign';
import type { Direction } from '../model/direction-schema';
import { stationsInWords, type StationInWords } from '../model/entry-point-words';
import type { Hotspot } from '../model/hotspots';

export interface StationEntrancesProps {
  /** The stations whose entrances the card lists. */
  stations: readonly Hotspot[];
  /** Stations the map shows entrances at too, and the card does not list: for a screen reader alone. */
  heardOnly?: readonly Hotspot[];
  /** The trip open, whose way decides which are listed, as on the map; null with none. */
  trip: Direction | null;
}

/** One station's list (Figma 5419:3280), 16 in as the rest of either card is. */
function StationList({ name, entrances }: StationInWords) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      data-testid="station-entrances"
      className="flex w-full flex-col gap-2.5 px-4 py-5 font-sn-pro"
    >
      <h3 id={headingId} className="text-base-lower/6 font-bold text-text-primary">
        Entrances at {name}
      </h3>
      <ul className="flex flex-col gap-2.5">
        {entrances.map(({ key, entrance, words }) => (
          <li key={key} className="flex items-start gap-3">
            <span className="w-13 shrink-0">
              <EntranceSign entrance={entrance} isDecorative />
            </span>
            <span className="min-w-0 flex-1 text-sm/5 text-text-secondary">{words}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The stations a card does not list, under one heading in one list, each entrance after its
 * station's name: a trip has some twenty, too many to be a heading each.
 */
function HeardList({ stations }: { stations: readonly StationInWords[] }) {
  const headingId = useId();
  if (stations.length === 0) return null;
  return (
    <div className="sr-only">
      <h3 id={headingId}>Entrances at the other stations</h3>
      <ul aria-labelledby={headingId}>
        {stations.flatMap(({ id, name, entrances }) =>
          entrances.map(({ key, words }) => <li key={`${id} ${key}`}>{`${name}: ${words}`}</li>),
        )}
      </ul>
    </div>
  );
}

/**
 * The stations' entrances as words, each beside the sign the map draws there: the same facts, for
 * people who can't see the map or who want to read them. A chunk of its own (EntrancesWhenMarked).
 */
export function StationEntrances({ stations, heardOnly = [], trip }: StationEntrancesProps) {
  return (
    <>
      {stationsInWords(stations, trip).map((station) => (
        <StationList key={station.id} {...station} />
      ))}
      <HeardList stations={stationsInWords(heardOnly, trip)} />
    </>
  );
}
