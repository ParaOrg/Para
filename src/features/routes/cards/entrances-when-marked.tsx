import { Suspense } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { StationEntrancesProps } from './station-entrances';

// The words and the signs beside them, fetched by the first card with an entrance to list.
const fetchEntrances = retryingImport(() => import('./station-entrances'));
const StationEntrances = retryingLazy(() =>
  fetchEntrances().then((module) => module.StationEntrances),
);

const isMarked = ({ entryPoints }: StationEntrancesProps['stations'][number]) =>
  !!entryPoints?.length;

/** The stations' entrances in words (StationEntrances); nothing, and nothing fetched, while none is marked. */
export function EntrancesWhenMarked({ stations, heardOnly = [], trip }: StationEntrancesProps) {
  if (!stations.some(isMarked) && !heardOnly.some(isMarked)) return null;
  return (
    <Suspense fallback={null}>
      <StationEntrances stations={stations} heardOnly={heardOnly} trip={trip} />
    </Suspense>
  );
}
