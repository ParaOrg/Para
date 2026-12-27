import type { HotspotKind } from '@/features/routes/model/hotspots';
import { HintuanIcon, TerminalIcon } from '@/shared/ui/route-icons';

/** A hotspot's sign: T for a terminal, H for a hintuan. */
export function HotspotIcon({ kind }: { kind: HotspotKind }) {
  return kind === 'terminal' ? <TerminalIcon /> : <HintuanIcon />;
}
