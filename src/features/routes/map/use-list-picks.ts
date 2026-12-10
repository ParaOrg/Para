import { useCallback, useState } from 'react';

import { NO_PICKS, passesModePicks, type ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

/**
 * The kinds of ride the route lists narrow to (ModeFilterMenu), several at once, none picked being
 * All: All again with each new list, or with `keepsPicks` kept from list to list, as the public
 * map's own filter has them (MapFilter; the map draws only those at rest). The map lights what
 * passes them, as the cards show; a hotspot's own card does not follow them.
 */
export function useListPicks<T extends Direction>(
  keepsPicks: boolean,
  setCandidates: (candidates: T[]) => void,
) {
  const [modePicks, setModePicks] = useState<ModePicks>(NO_PICKS);
  /** A new list under a tap: every kind of ride again, unless the picks are kept. */
  const listRoutes = useCallback(
    (candidates: T[]) => {
      setCandidates(candidates);
      if (!keepsPicks) setModePicks(NO_PICKS);
    },
    [keepsPicks, setCandidates],
  );
  /** A trip's ‹ list, led by the trip's own route: the picks kept only where they keep it. */
  const pickForListLedBy = useCallback(
    (lead: T | undefined) =>
      setModePicks((picks) =>
        keepsPicks && lead && passesModePicks(lead, picks) ? picks : NO_PICKS,
      ),
    [keepsPicks],
  );
  return { modePicks, setModePicks, listRoutes, pickForListLedBy };
}
