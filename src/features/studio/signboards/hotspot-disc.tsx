import type { HotspotKind } from '@/features/routes/model/hotspots';
import { HintuanIcon, TerminalIcon } from '@/shared/ui/route-icons';

/** A hotspot's mark, 22 across, on a list's row and under a board on the map: H, or T for a terminal. */
export function HotspotDisc({ kind }: { kind: HotspotKind }) {
  return (
    <span
      aria-hidden
      className="flex size-5.5 shrink-0 rounded-full bg-bg-surface p-px text-text-primary *:size-full"
    >
      {kind === 'terminal' ? <TerminalIcon /> : <HintuanIcon />}
    </span>
  );
}
