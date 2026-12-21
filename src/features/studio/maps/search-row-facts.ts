import {
  type SearchIconKind,
  type SearchRowFacts,
} from '@/features/routes/search/search-row-facts-type';
import {
  LANDMARK_KIND_LABEL,
  areaDetail,
  boxToOpen,
  type SearchRow,
} from '@/features/routes/search/search-rows';
import { isStreetSpot } from '@/features/routes/search/street-search';

import { PASTED_SPOT_ID } from './pasted-location-spot';

/** What a station of each line is called under its name; a train's is its line's code. */
const STATION_WORDS: Readonly<Record<string, string>> = {
  PRFS: 'Ferry station',
  'EDSA-C': 'EDSA Carousel station',
};

const withMatched = (detail: string, label: string, matchedTerm: string): string =>
  matchedTerm === label ? detail : `${detail} · ${matchedTerm}`;

/** A row's facts, as its row in the list shows them. */
export function searchRowFacts(row: SearchRow): SearchRowFacts {
  if (row.type === 'place') {
    const { place, matchedTerm } = row.match;
    const box = boxToOpen(row.match);
    const line = place.hotspots.find((hotspot) => hotspot.line)?.line ?? null;
    const kindWord = box.kind === 'terminal' ? 'Terminal' : 'Hintuan';
    const stationWord = line && (STATION_WORDS[line] ?? `${line} station`);
    const icon = line === 'PRFS' ? 'ferry' : line ? 'station' : box.kind;
    return {
      icon,
      label: place.label,
      detail: withMatched(stationWord || kindWord, place.label, matchedTerm),
      line,
      note: row.note,
    };
  }
  if (row.type === 'area') {
    const { area, label } = row.match;
    const icon = area.kind === 'barangay' ? 'barangay' : 'city';
    return { icon, label, detail: areaDetail(row.match), line: null, note: null };
  }
  if (row.type === 'spot') {
    const { spot } = row.match;
    let icon: SearchIconKind = 'place';
    if (spot.id === PASTED_SPOT_ID) icon = 'pin';
    else if (isStreetSpot(spot)) icon = 'street';
    return { icon, label: spot.label, detail: spot.detail, line: null, note: null };
  }
  const { landmark, matchedTerm } = row.match;
  const { kind } = landmark;
  return {
    icon: kind === 'barangay' || kind === 'street' ? kind : 'place',
    label: landmark.name,
    detail: withMatched(LANDMARK_KIND_LABEL[kind], landmark.name, matchedTerm),
    line: null,
    note: null,
  };
}
