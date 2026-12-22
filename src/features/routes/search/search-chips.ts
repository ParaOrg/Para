import { haversine, type LngLat } from '@/shared/utils/geo';

import type { SearchRow } from './search-rows';
import { BUSWAY_LINES } from '../model/busway';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import { isParaPlace, paraPlaceNames, type FoldedLandmark } from '../model/para-place-names';
import { searchablePlaces } from '../model/place-search';
import { isRailLine } from '../model/routes';
import type { Landmark, LandmarkKind } from '../published/landmark-file-schema';

/*
 * The chips before anything is typed (commuter search, ticket 03; open question 3): each lists one
 * kind of place nearest first, from the commuter or from the middle of the map in sight.
 */

export type ChipKind = 'terminals' | 'stations' | 'malls' | 'schools';

/** The chips in the order the row shows them (frame 2), each with its words. */
export const SEARCH_CHIPS: readonly { kind: ChipKind; label: string }[] = [
  { kind: 'terminals', label: 'Terminals' },
  { kind: 'stations', label: 'Stations' },
  { kind: 'malls', label: 'Malls' },
  { kind: 'schools', label: 'Schools' },
];

/** The most places a chip lists. */
export const MAX_CHIP_PLACES = 40;

/** One place a chip lists, with how far it is: a Para box, or an OpenStreetMap landmark. */
export type ChipPlace =
  | { type: 'hotspot'; hotspot: Hotspot; distanceM: number }
  | { type: 'landmark'; landmark: Landmark; distanceM: number };

/** The landmark file's kinds each chip takes: Schools both schools and universities. */
const LANDMARK_KINDS: Readonly<Record<ChipKind, readonly LandmarkKind[]>> = {
  terminals: [],
  stations: ['station'],
  malls: ['mall'],
  schools: ['school', 'university'],
};

/** Para's own boxes a chip takes: its terminals, or its train and Carousel stations. */
function isChipBox(kind: ChipKind, hotspot: Hotspot): boolean {
  if (kind === 'terminals') return hotspot.kind === 'terminal';
  if (kind !== 'stations') return false;
  return isRailLine(hotspot.line) || BUSWAY_LINES.some((line) => line === hotspot.line);
}

const nameOf = (place: ChipPlace): string =>
  place.type === 'hotspot' ? hotspotLabel(place.hotspot) : place.landmark.name;

/**
 * The places a chip lists, nearest `from` first (equal ones by name), MAX_CHIP_PLACES at most:
 * Para's boxes of its kind and the landmarks of its kinds together. A landmark that is one of
 * those boxes (isParaPlace: a name of the box's place within SAME_PLACE_M, as typed search has it)
 * is left out, so a station is listed once, as Para's, before the cap counts it; for Stations, so
 * is the ferry's, which Para has as a ferry terminal, not a station.
 */
export function chipPlaces(
  kind: ChipKind,
  hotspots: readonly Hotspot[],
  landmarks: readonly FoldedLandmark[],
  from: LngLat,
): ChipPlace[] {
  const kinds = LANDMARK_KINDS[kind];
  const chipBoxes = hotspots.filter((hotspot) => isChipBox(kind, hotspot));
  const twinBoxes = kind === 'stations' ? hotspots.filter((hotspot) => hotspot.line) : chipBoxes;
  const boxNames = paraPlaceNames(searchablePlaces(twinBoxes));
  const boxes = chipBoxes.map((hotspot): ChipPlace => {
    const distanceM = haversine(from, hotspot.point.coordinates);
    return { type: 'hotspot', hotspot, distanceM };
  });
  const marks = landmarks
    .filter((folded) => kinds.includes(folded.landmark.kind) && !isParaPlace(folded, boxNames))
    .map(({ landmark }): ChipPlace => {
      const distanceM = haversine(from, landmark.point);
      return { type: 'landmark', landmark, distanceM };
    });
  return [...boxes, ...marks]
    .sort((a, b) => a.distanceM - b.distanceM || nameOf(a).localeCompare(nameOf(b)))
    .slice(0, MAX_CHIP_PLACES);
}

/** Whether a chip needs the landmark file: every one but Terminals. */
export const chipNeedsLandmarks = (kind: ChipKind): boolean => LANDMARK_KINDS[kind].length > 0;

/** A chip's place as the result row it is: a Para place's, or a landmark's. */
export type ChipRow = Extract<SearchRow, { type: 'place' | 'landmark' }>;

/**
 * A chip's place as a search result, so a pick opens it as a result row opens the same place: a
 * box its card, a landmark its routes near here.
 */
export function rowOfChipPlace(place: ChipPlace): ChipRow {
  const match = { quality: 'whole', distanceM: place.distanceM } as const;
  if (place.type === 'landmark') {
    const { landmark } = place;
    return {
      type: 'landmark',
      match: { ...match, landmark, foldedNames: [], matchedTerm: landmark.name },
    };
  }
  const label = hotspotLabel(place.hotspot);
  const searchPlace = { key: place.hotspot.id, label, hotspots: [place.hotspot], terms: [label] };
  return {
    type: 'place',
    match: { ...match, place: searchPlace, matchedTerm: label },
    vehicles: [],
    note: null,
  };
}
