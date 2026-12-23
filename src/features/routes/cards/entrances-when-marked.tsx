import { Suspense, useEffect, useState, type ReactNode } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { StationEntrancesProps } from './station-entrances';

// The words and the signs beside them, fetched by the first card with an entrance to list.
const fetchEntrances = retryingImport(() => import('./station-entrances'));
const StationEntrances = retryingLazy(() =>
  fetchEntrances().then((module) => module.StationEntrances),
);

/** How long what is under the words waits for them, so it is not pushed down as they come. */
const WAIT_MS = 1000;

/** `children`, once the words have been waited for long enough. */
function AfterTheWait({ children }: { children: ReactNode }) {
  const [isOver, setIsOver] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsOver(true), WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isOver ? children : null;
}

const isMarked = ({ entryPoints }: StationEntrancesProps['stations'][number]) =>
  !!entryPoints?.length;

/**
 * The stations' entrances in words (StationEntrances), over `children`, what the card has under
 * them; `children` alone, and nothing fetched, while none is marked.
 */
export function EntrancesWhenMarked({
  stations,
  heardOnly = [],
  trip,
  children,
}: StationEntrancesProps & { children?: ReactNode }) {
  const [listed, heard] = [stations.filter(isMarked), heardOnly.filter(isMarked)];
  if (listed.length === 0 && heard.length === 0) return children;
  return (
    <Suspense fallback={<AfterTheWait>{children}</AfterTheWait>}>
      <StationEntrances stations={listed} heardOnly={heard} trip={trip} />
      {children}
    </Suspense>
  );
}
