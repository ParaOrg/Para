import { useMemo } from 'react';

import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';

import type { DraftRow } from '../data/review-schema';
import { useReviewNames } from '../data/use-review-query';

/**
 * The places' names by id, for the routes drafted between them: those on the map as their cards
 * say them, whether or not the published map could be read, and the taken-down and drafted ones.
 */
export function useDraftPlaces(
  drafts: DraftRow[],
  hotspots: readonly HotspotRow[],
): ReadonlyMap<string, string> {
  const names = useReviewNames(drafts);
  return useMemo(
    () => new Map([...names, ...hotspots.map((s) => [s.id, hotspotLabel(s)] as const)]),
    [names, hotspots],
  );
}
