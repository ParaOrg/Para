import { useQuery } from '@tanstack/react-query';

import type { AreaOutlineGeometry } from '@/features/routes/published/area-file-schema';
import { AREA_FILES } from '@/features/routes/search/use-areas';
import { bboxContains, type LngLat } from '@/shared/utils/geo';

import { cityKeys } from './city-keys';

/** A city or a municipality, with its outline. */
export interface City {
  id: string;
  name: string;
  outline: AreaOutlineGeometry;
}

export type CitiesRead =
  | { status: 'loading' }
  | { status: 'failed'; retry: () => void }
  | { status: 'ready'; cities: readonly City[] };

/**
 * The cities whose boxes hold any of `points`: which one holds a point is for its outline to say.
 * Read from the area files place search reads, once a visit, for they change with a release only.
 */
export function useCitiesQuery(points: readonly LngLat[]): CitiesRead {
  const index = useQuery({
    queryKey: cityKeys.index,
    queryFn: AREA_FILES.index,
    enabled: points.length > 0,
    staleTime: Infinity,
  });
  const near = (index.data?.areas ?? []).filter(
    ({ kind, bbox }) => kind !== 'barangay' && points.some((point) => bboxContains(bbox, point)),
  );
  const outlines = useQuery({
    queryKey: cityKeys.outlines(near.map(({ id }) => id)),
    queryFn: () =>
      Promise.all(
        near.map(async ({ id, name }) => ({ id, name, outline: await AREA_FILES.outline(id) })),
      ),
    enabled: index.isSuccess,
    staleTime: Infinity,
    // A hotspot in one more city leaves the others listed while that one is read.
    placeholderData: (before) => before,
  });

  if (points.length === 0) return { status: 'ready', cities: [] };
  const failed = [index, outlines].find((read) => read.isError);
  if (failed) return { status: 'failed', retry: () => void failed.refetch() };
  return outlines.data ? { status: 'ready', cities: outlines.data } : { status: 'loading' };
}
