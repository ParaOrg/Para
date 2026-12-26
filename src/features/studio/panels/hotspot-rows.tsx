import { hotspotLabel, type HotspotRow } from '@/features/routes/model/hotspots';

import { KIND_WORD } from './place-summary';
import { RouteRow } from './route-row';
import { HotspotIcon } from '../common/hotspot-icon';

interface HotspotRowsProps {
  hotspots: readonly HotspotRow[];
  onHotspot: (hotspot: HotspotRow) => void;
}

/** The hotspots under a tap, over the routes: each opens its card. */
export function HotspotRows({ hotspots, onHotspot }: HotspotRowsProps) {
  return hotspots.map((s) => (
    <li key={s.id}>
      <RouteRow
        data-testid="chooser-item"
        data-hotspot={s.id}
        tone={s.kind}
        icon={<HotspotIcon kind={s.kind} />}
        name={hotspotLabel(s)}
        detail={KIND_WORD[s.kind]}
        onClick={() => onHotspot(s)}
      />
    </li>
  ));
}
