import { haversine, type LngLat } from '@/shared/utils/geo';

import type { Spot, SpotMatch } from './spot-source';
import type { StreetFile } from './street-files';
import { foldStreetName } from './street-names';
import { lettersOf, matchFolded, qualityRank, type MatchQuality } from '../model/place-search';

/*
 * Place search's streets (studio search, step 3, "All named streets"): every named street
 * OpenStreetMap has in the map's area, one per city, matched as places are but with their short
 * forms written out (street-names.ts), and listed as spots (the studio's Streets group): a pick
 * fits the camera to the street.
 */

/** A street's spot id starts so: what puts its row in the Streets group, with the street glyph. */
export const STREET_SPOT_PREFIX = 'street:';

export const isStreetSpot = (spot: Spot): boolean => spot.id.startsWith(STREET_SPOT_PREFIX);

/** A street with its names folded once, so a keystroke over a file folds only the query. */
export interface SearchStreet {
  spot: Spot;
  /** 0 for a motorway to a secondary road, 1 a tertiary, 2 any other: the bigger road first. */
  roadSize: number;
  /** Its name, then its other names, each beside its fold and that fold's letters. */
  terms: { term: string; folded: string; letters: number }[];
}

/** What the row says under a street's name: its barangay and city, or what it is. */
const whereLabel = (places: readonly string[], city: number, barangay: number): string =>
  [places[barangay], places[city]].filter((name) => name !== undefined).join(', ') || 'Street';

/** A file's streets, ready to search. */
export function searchableStreets(file: StreetFile): SearchStreet[] {
  return file.streets.map((row) => {
    const [id, name, roadSize, city, barangay, west, south, east, north, lng, lat] = row;
    const otherNames = row[11] ?? [];
    return {
      spot: {
        id: `${STREET_SPOT_PREFIX}${id}`,
        label: name,
        detail: whereLabel(file.places, city, barangay),
        point: [lng, lat],
        box: [west, south, east, north],
      },
      roadSize,
      terms: [name, ...otherNames].map((term) => {
        const folded = foldStreetName(term);
        return { term, folded, letters: lettersOf(folded) };
      }),
    };
  });
}

interface Found {
  street: SearchStreet;
  quality: MatchQuality;
  /** The quality as a number, best first (qualityRank). */
  rank: number;
  /** Its own name matched, not only another of its names. */
  isOwnName: boolean;
  matchedTerm: string;
  distanceM: number | null;
}

/** A street's best match over its names and the query's forms; its own name wins a tie. */
function bestOf(street: SearchStreet, forms: readonly string[]) {
  let best: Pick<Found, 'quality' | 'rank' | 'isOwnName' | 'matchedTerm'> | null = null;
  for (const [index, { term, folded, letters }] of street.terms.entries()) {
    for (const form of forms) {
      const quality = matchFolded(form, folded, letters);
      if (!quality) continue;
      const rank = qualityRank(quality);
      const isOwnName = index === 0;
      if (!best || rank < best.rank || (rank === best.rank && isOwnName && !best.isOwnName))
        best = { quality, rank, isOwnName, matchedTerm: term };
    }
  }
  return best;
}

/**
 * The streets a query matches, in the forms streetQueryForms gives, best first: the whole name,
 * then its start, a word's start, inside it, then a typo; then a street's own name before another
 * of its names, the bigger road first, the nearest `from` (the map's centre), and by name. A
 * street found by another name says it after where it is ("Quezon City · Highway 54").
 */
export function searchStreets(
  forms: readonly string[],
  streets: readonly SearchStreet[],
  from: LngLat | null,
): SpotMatch[] {
  if (forms.length === 0) return [];
  const found: Found[] = [];
  for (const street of streets) {
    const best = bestOf(street, forms);
    if (!best) continue;
    const distanceM = from ? haversine(from, street.spot.point) : null;
    found.push({ street, distanceM, ...best });
  }
  found.sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(b.isOwnName) - Number(a.isOwnName) ||
      a.street.roadSize - b.street.roadSize ||
      (a.distanceM ?? 0) - (b.distanceM ?? 0) ||
      a.street.spot.label.localeCompare(b.street.spot.label),
  );
  return found.map(({ street: { spot }, quality, isOwnName, matchedTerm, distanceM }) => ({
    spot: isOwnName ? spot : { ...spot, detail: `${spot.detail} · ${matchedTerm}` },
    quality,
    distanceM,
  }));
}
