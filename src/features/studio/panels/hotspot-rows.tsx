import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';
import { HintuanIcon, TerminalIcon } from '@/shared/ui/route-icons';

import { RouteRow } from './route-row';

const KIND = {
  terminal: { word: 'Terminal', icon: <TerminalIcon /> },
  hintuan: { word: 'Hintuan', icon: <HintuanIcon /> },
};

interface HotspotRowsProps {
  hotspots: readonly HotspotRow[];
  onHotspot: (hotspot: HotspotRow) => void;
}

/** The hotspots under a tap, over the routes: each opens its card. */
export function HotspotRows({ hotspots, onHotspot }: HotspotRowsProps) {
  return hotspots.map((s) => {
    const kind = KIND[s.kind === 'terminal' ? 'terminal' : 'hintuan'];
    return (
      <li key={s.id}>
        <RouteRow
          data-testid="chooser-item"
          data-hotspot={s.id}
          tone={s.kind === 'terminal' ? 'terminal' : 'hintuan'}
          icon={kind.icon}
          name={hotspotLabel(s)}
          detail={kind.word}
          onClick={() => onHotspot(s)}
        />
      </li>
    );
  });
}
