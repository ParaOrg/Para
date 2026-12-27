import type { SpotMatch } from './spot-source';
import type { AreaMatch } from '../model/area-search';
import type { Hotspot } from '../model/hotspots';
import type { LandmarkMatch, SearchLandmark, SearchResults } from '../model/landmark-search';
import type { PlaceMatch, SearchPlace } from '../model/place-search';
import type { Vehicle } from '../model/vehicles';
import type { AreaKind } from '../published/area-file-schema';
import type { LandmarkKind } from '../published/landmark-file-schema';

/**
 * The most results listed: more than a phone shows above its keyboard. Here, apart from the
 * search's hook, so the studio's store worker reads it without bringing React along.
 */
export const MAX_RESULTS = 8;

/** The most areas listed, after Para's places: "4 or 5 a group" (Studio search proposal). */
export const MAX_AREA_RESULTS = 5;

/**
 * One row of place search's results: a Para place with what rides from it, an area, a landmark or
 * a spot.
 */
export type SearchRow =
  | {
      type: 'place';
      match: PlaceMatch;
      vehicles: Vehicle[];
      /** A word after the place's label, from the caller: the studio's "Draft". */
      note: string | null;
    }
  | { type: 'area'; match: AreaMatch }
  | { type: 'landmark'; match: LandmarkMatch }
  | { type: 'spot'; match: SpotMatch };

/** A row's key, stable while the results stand: a place's by its name, the others by their id. */
export function rowKey(row: SearchRow): string {
  if (row.type === 'place') return `place:${row.match.place.key}`;
  if (row.type === 'area') return `area:${row.match.area.id}`;
  if (row.type === 'landmark') return `landmark:${row.match.landmark.id}`;
  return `spot:${row.match.spot.id}`;
}

/** What each kind of landmark is called beside its name. */
export const LANDMARK_KIND_LABEL = {
  mall: 'Mall',
  school: 'School',
  university: 'University',
  hospital: 'Hospital',
  worship: 'Place of worship',
  market: 'Market',
  station: 'Station',
  barangay: 'Barangay',
  street: 'Street',
} satisfies Record<LandmarkKind, string>;

const AREA_KIND_LABEL = {
  city: 'City',
  municipality: 'Municipality',
  barangay: 'Barangay',
} satisfies Record<AreaKind, string>;

/** An area's line under its name: its kind, and a barangay's city ("Barangay · Marikina"). */
export function areaDetail({ area, parentName }: AreaMatch): string {
  const kind = AREA_KIND_LABEL[area.kind];
  return parentName ? `${kind} · ${parentName}` : kind;
}

/**
 * The landmarks listed beside the areas: a landmark that is one of the areas, by its OpenStreetMap
 * id, left out, as its area row names its city (the owner, 2026-12-11). Only by id: the landmark
 * file's "barangay" kind also holds streets, creeks and barangays the index leaves out.
 */
export function landmarksBesideAreas(
  landmarks: readonly SearchLandmark[],
  areaIds: ReadonlySet<string>,
): SearchLandmark[] {
  return landmarks.filter(({ landmark }) => !areaIds.has(landmark.id));
}

/** The words before the OpenStreetMap credit under the results, or null when no row needs it. */
export function osmCreditWords(hasLandmarkRow: boolean, hasAreaRow: boolean): string | null {
  if (hasLandmarkRow && hasAreaRow) return 'Landmarks and areas';
  if (hasLandmarkRow) return 'Landmarks';
  return hasAreaRow ? 'Areas' : null;
}

/** What a place's row says beside its label: what rides from it, and the caller's note. */
export interface PlaceFacts {
  vehicles: Vehicle[];
  note: string | null;
}

/** The rows in the order they are listed: Para's places, the areas, the landmarks, the spots. */
export function searchRowsOf(
  { places, landmarks }: SearchResults,
  areas: readonly AreaMatch[],
  spots: readonly SpotMatch[],
  factsOf: (place: SearchPlace) => PlaceFacts,
): SearchRow[] {
  return [
    ...places.map((match) => ({ type: 'place' as const, match, ...factsOf(match.place) })),
    ...areas.map((match) => ({ type: 'area' as const, match })),
    ...landmarks.map((match) => ({ type: 'landmark' as const, match })),
    ...spots.map((match) => ({ type: 'spot' as const, match })),
  ];
}

/** The box a place opens by, as a tap on its name would: its terminal, else its first box. */
export function boxToOpen(match: PlaceMatch): Hotspot {
  const { hotspots } = match.place;
  return hotspots.find((h) => h.kind === 'terminal') ?? hotspots[0];
}
