import { kmLabel } from '@/shared/utils/geo';

import { kindWords } from './area-words';
import { resultId } from './place-search-results';
import {
  rowOfChipPlace,
  SEARCH_CHIPS,
  type ChipKind,
  type ChipPlace,
  type ChipRow,
} from './search-chips';
import { SchoolIcon } from './search-icons';
import { SearchResultRow } from './search-result-row';
import type { SearchRowFacts } from './search-row-facts-type';
import type { SearchRow } from './search-rows';
import { SearchSourceNotes } from './search-source-notes';
import type { LandmarksState } from './use-landmarks';

interface ChipPlacesProps {
  /** The listbox's id: the field's aria-controls names it. */
  id: string;
  kind: ChipKind;
  places: readonly ChipPlace[];
  activeIndex: number;
  /** The landmark file as this chip needs it, under the rows while loading or failed; null: none. */
  source: { state: LandmarksState; retry: () => void } | null;
  onPick: (row: SearchRow) => void;
}

/** The row's glyph: a box's T or H disc, a station's, else Maki's shop. */
const iconOf = (place: ChipPlace): SearchRowFacts['icon'] => {
  if (place.type === 'landmark') return place.landmark.kind === 'station' ? 'station' : 'place';
  if (place.hotspot.line) return 'station';
  return place.hotspot.kind;
};

/** A place's row as it says it: its name, then its kind and how far it is. */
function factsOf(place: ChipPlace, row: ChipRow): SearchRowFacts {
  return {
    icon: iconOf(place),
    label: row.type === 'place' ? row.match.place.label : row.match.landmark.name,
    detail: `${kindWords(row)} · ${kmLabel(place.distanceM)}`,
    line: place.type === 'hotspot' ? (place.hotspot.line ?? null) : null,
    note: null,
  };
}

/**
 * A picked chip's places (open question 3): that kind nearest first, up to 40, each with how far
 * it is, opened as a result row opens it. The one part the answer to that question shapes.
 */
export function ChipPlaces({ id, kind, places, activeIndex, source, onPick }: ChipPlacesProps) {
  const label = SEARCH_CHIPS.find((chip) => chip.kind === kind)?.label ?? '';
  const listed = places.map((place) => ({ place, row: rowOfChipPlace(place) }));
  return (
    <>
      {places.length > 0 && (
        <div id={id} role="listbox" aria-label={`${label}, nearest first`}>
          {listed.map(({ place, row }, index) => (
            <SearchResultRow
              key={place.type === 'hotspot' ? place.hotspot.id : place.landmark.id}
              id={resultId(id, index)}
              facts={factsOf(place, row)}
              typed=""
              isActive={index === activeIndex}
              onPick={() => onPick(row)}
              glyph={kind === 'schools' ? <SchoolIcon /> : undefined}
            />
          ))}
        </div>
      )}
      {source && (
        <SearchSourceNotes
          rows={listed.map(({ row }) => row)}
          landmarks={source.state}
          onRetry={source.retry}
        />
      )}
    </>
  );
}
