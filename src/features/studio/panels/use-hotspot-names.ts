import { useMemo, useState } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { knownInformalNames } from './hotspot-checks';
import { parseAliases } from './parse-aliases';

/** A hotspot's two names as typed, with what the form offers for them; and its other names as a save keeps them. */
export function useHotspotNames(existing: HotspotRow | null, hotspots: readonly HotspotRow[]) {
  const [name, setName] = useState(existing?.name ?? '');
  const [informal, setInformal] = useState(existing?.informal ?? '');
  // The informal names already in use, offered as suggestions so a second box
  // for the same place joins the group instead of starting "SM  Fairview".
  const knownInformal = useMemo(
    () => knownInformalNames(hotspots, existing?.id),
    [hotspots, existing?.id],
  );
  return {
    names: { name, onNameChange: setName, informal, onInformalChange: setInformal, knownInformal },
    // Also called is off the form for now; a box that has them keeps them.
    aliases: parseAliases(existing?.aliases?.join(', ') ?? '', [name, informal]),
  };
}
