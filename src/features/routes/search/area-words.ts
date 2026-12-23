import type { LngLat } from '@/shared/utils/geo';

import { LANDMARK_KIND_LABEL, boxToOpen } from './search-rows';
import { MODE_LABEL } from '../cards/route-modes';
import { areaLabel } from '../model/area-search';
import { BUSWAY_LINES } from '../model/busway';
import type { Hotspot } from '../model/hotspots';
import type { LandmarkMatch } from '../model/landmark-search';
import type { PlaceMatch } from '../model/place-search';
import { FERRY_LINES, isRailLine } from '../model/routes';
import type { Vehicle } from '../model/vehicles';
import type { Area } from '../published/area-file-schema';

/*
 * The "kind · area" words under a result (commuter search, ticket 05): "Hintuan · Cubao, Quezon
 * City". Worked out on the phone from the area index the search already reads; no point leaves it.
 */

/** The barangay and city a point is in, and the two joined as a row says them. */
export interface AreaWords {
  /** "Cubao", or "Barangay 45" for a barangay named by its number; null when none was found. */
  barangay: string | null;
  city: string | null;
  /** "Cubao, Quezon City"; the city alone without a barangay. */
  text: string;
}

const boxArea = ({ bbox: [west, south, east, north] }: Area) => (east - west) * (north - south);

const boxHolds = ({ bbox: [west, south, east, north] }: Area, [lng, lat]: LngLat) =>
  lng >= west && lng <= east && lat >= south && lat <= north;

/** Smaller box first; equal boxes by id, so the pick never depends on the index's order. */
const isSmaller = (a: Area, b: Area) =>
  boxArea(a) < boxArea(b) || (boxArea(a) === boxArea(b) && a.id < b.id);

/** The smallest of the areas of this kind whose box holds the point, or null. */
function smallestHolding(point: LngLat, areas: readonly Area[], isBarangay: boolean): Area | null {
  let smallest: Area | null = null;
  for (const area of areas) {
    if ((area.kind === 'barangay') !== isBarangay || !boxHolds(area, point)) continue;
    if (!smallest || isSmaller(area, smallest)) smallest = area;
  }
  return smallest;
}

/**
 * The barangay and city a point is in: the smallest barangay whose box holds it, and that
 * barangay's city or municipality; with no barangay, the smallest city's alone; null with neither.
 * From boxes, not outlines, so near a border it can name the neighbour (open question 6).
 */
export function areaWordsAt(point: LngLat, areas: readonly Area[]): AreaWords | null {
  const barangay = smallestHolding(point, areas, true);
  const city = barangay
    ? (areas.find(({ id }) => id === barangay.parent) ?? null)
    : smallestHolding(point, areas, false);
  if (!barangay && !city) return null;
  const barangayName = barangay ? areaLabel(barangay) : null;
  const cityName = city?.name ?? null;
  return {
    barangay: barangayName,
    city: cityName,
    text: [barangayName, cityName].filter(Boolean).join(', '),
  };
}

/** A row whose kind is said before the dot: a Para place, a landmark or a street, or a route. */
export type KindRow =
  | { type: 'place'; match: PlaceMatch }
  | { type: 'landmark'; match: LandmarkMatch }
  | { type: 'route'; match: { vehicle: Vehicle | null } };

/**
 * A Para box's kind: "Terminal" or "Hintuan", a station's line ("LRT-2 station"), "Carousel
 * station" for the busway's stop, "Ferry terminal" for a ferry's stop.
 */
export function boxKindWords({ line, kind }: Hotspot): string {
  if (isRailLine(line)) return `${line} station`;
  if (BUSWAY_LINES.some((busway) => busway === line)) return 'Carousel station';
  if (FERRY_LINES.some((ferry) => ferry === line)) return 'Ferry terminal';
  return kind === 'terminal' ? 'Terminal' : 'Hintuan';
}

/**
 * The kind before the dot: a Para place's (boxKindWords); a landmark's kind, "Street" for a
 * street; a route's mode.
 */
export function kindWords(row: KindRow): string {
  if (row.type === 'landmark') return LANDMARK_KIND_LABEL[row.match.landmark.kind];
  if (row.type === 'route') return row.match.vehicle ? MODE_LABEL[row.match.vehicle] : 'Route';
  return boxKindWords(boxToOpen(row.match));
}

/** The row's second line: its kind, then its area when the index has been read. */
export function kindAndArea(kind: string, words: AreaWords | null): string {
  return words ? `${kind} · ${words.text}` : kind;
}
