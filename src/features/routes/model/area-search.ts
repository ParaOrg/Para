import { haversine, type LngLat } from '@/shared/utils/geo';

import {
  foldForSearch,
  lettersOf,
  matchFolded,
  qualityRank,
  type MatchQuality,
} from './place-search';
import type { Area } from '../published/area-file-schema';

/*
 * Area search (the owner, 2026-12-11 and 2026-12-15): OpenStreetMap's cities, municipalities and
 * barangays matched by name as places and landmarks are, each barangay with the city or
 * municipality it sits in, so two barangays of one name tell apart.
 */

export interface AreaMatch {
  area: Area;
  /** What the row calls it: its name, or "Barangay 45" for a barangay named by its number. */
  label: string;
  /** A barangay's city or municipality; null for a city or municipality. */
  parentName: string | null;
  quality: MatchQuality;
  /** Straight-line metres from where the search was made to the area's point; null without one. */
  distanceM: number | null;
}

/** An area with its names folded once, so a keystroke over thousands folds only the query. */
export interface SearchArea {
  area: Area;
  label: string;
  parentName: string | null;
  terms: { folded: string; letters: number }[];
}

/**
 * What a row calls an area: its name, but "Barangay 45" for Manila's (and others') barangays that
 * OpenStreetMap names by their number alone ("45", "10-B").
 */
export function areaLabel(area: Area): string {
  return area.kind === 'barangay' && /^\d/.test(area.name) ? `Barangay ${area.name}` : area.name;
}

/** The areas ready to search: each one's label and name folded once, and its parent's name. */
export function searchableAreas(areas: readonly Area[]): SearchArea[] {
  const nameOf = new Map(areas.map((area) => [area.id, area.name]));
  return areas.map((area) => {
    const label = areaLabel(area);
    const folds = new Set([label, area.name].map(foldForSearch));
    return {
      area,
      label,
      parentName: (area.parent && nameOf.get(area.parent)) ?? null,
      terms: [...folds].map((folded) => ({ folded, letters: lettersOf(folded) })),
    };
  });
}

/** A city or municipality before a barangay of the same match: the bigger place is likelier meant. */
const kindRank = (area: Area) => (area.kind === 'barangay' ? 1 : 0);

/** The areas the query matches: best match first, then cities and municipalities, nearest, name. */
export function searchAreas(
  query: string,
  areas: readonly SearchArea[],
  from: LngLat | null = null,
): AreaMatch[] {
  const foldedQuery = foldForSearch(query);
  if (foldedQuery === '') return [];
  const matches: AreaMatch[] = [];
  for (const { area, label, parentName, terms } of areas) {
    let best: MatchQuality | null = null;
    for (const { folded, letters } of terms) {
      const quality = matchFolded(foldedQuery, folded, letters);
      if (quality && (!best || qualityRank(quality) < qualityRank(best))) best = quality;
    }
    if (!best) continue;
    const distanceM = from ? haversine(from, area.label) : null;
    matches.push({ area, label, parentName, quality: best, distanceM });
  }
  return matches.sort(
    (a, b) =>
      qualityRank(a.quality) - qualityRank(b.quality) ||
      kindRank(a.area) - kindRank(b.area) ||
      (a.distanceM ?? 0) - (b.distanceM ?? 0) ||
      a.label.localeCompare(b.label),
  );
}
