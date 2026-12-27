import type { HotspotKind } from '@/features/routes/model/hotspots';
import { cn } from '@/shared/utils/cn';

import { HotspotIcon } from '../common/hotspot-icon';

/** The colours a hotspot's box has on the map. */
const COLOUR = {
  terminal: 'text-map-pin-terminal-surface',
  hintuan: 'text-map-pin-hintuan-surface',
} satisfies Record<HotspotKind, string>;

/** A hotspot's mark, 22 across, on a list's row and under a board on the map: H, or T for a terminal. */
export function HotspotDisc({ kind }: { kind: HotspotKind }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-5.5 shrink-0 rounded-full bg-para-surface-default p-px *:size-full',
        COLOUR[kind],
      )}
    >
      <HotspotIcon kind={kind} />
    </span>
  );
}
