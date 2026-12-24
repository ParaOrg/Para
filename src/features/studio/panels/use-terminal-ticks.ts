import { useMemo, useState } from 'react';

import type { HotspotKind, HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop, type DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { tickedDirections, ticksAtOpening } from './hotspot-checks';
import { directionsStartingIn } from '../data/hotspots-geometry';

interface UseTerminalTicksOptions {
  kind: HotspotKind;
  ring: LngLat[];
  existing: HotspotRow | null;
  existingLinks: readonly string[];
  /** The directions the outline can reach, read in full; null until they are in. */
  lined: DirectionRow[] | null;
}

/** A terminal's checklist: the directions ticked, and a tick or untick of one. */
export function useTerminalTicks({
  kind,
  ring,
  existing,
  existingLinks,
  lined,
}: UseTerminalTicksOptions) {
  // Pre-ticked from the full lines, once they are in; a box the owner ticks or unticks before
  // then keeps the owner's choice over the pre-tick. Set during render, once, as the lines arrive.
  const [startTicks, setStartTicks] = useState(() => ticksAtOpening(kind, existing, existingLinks));
  if (lined && startTicks === null)
    setStartTicks(
      new Set(
        directionsStartingIn(
          ring,
          lined.filter((v) => !isLoop(v)),
        ),
      ),
    );
  const [chosen, setChosen] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const ticked = useMemo(() => tickedDirections(startTicks, chosen), [startTicks, chosen]);
  const toggle = (id: string) => setChosen((m) => new Map(m).set(id, !ticked.has(id)));
  return { ticked, toggle };
}
