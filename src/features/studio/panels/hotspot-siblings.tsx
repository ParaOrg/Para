import { useId } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';

import { awayLine, placeSummary } from './place-summary';
import { RouteRow } from './route-row';
import { HotspotIcon } from '../common/hotspot-icon';

interface HotspotSiblingsProps {
  hotspot: Hotspot;
  /** What the place is called. */
  place: string;
  /** Its other boxes (siblingsOf); none, no section. */
  siblings: readonly Hotspot[];
  onSibling: (id: string) => void;
}

/** The other boxes of the open one's place (Figma 52:1498): each shows itself on the map. */
export function HotspotSiblings({ hotspot, place, siblings, onSibling }: HotspotSiblingsProps) {
  const heading = useId();
  if (siblings.length === 0) return null;
  return (
    <section
      aria-labelledby={heading}
      data-testid="card-place"
      className="flex w-full flex-col gap-1"
    >
      <h3 id={heading} className="text-sm/5 font-bold text-para-text-primary">
        Part of {place} · {placeSummary([hotspot, ...siblings])}
      </h3>
      <ul className="flex flex-col gap-1">
        {siblings.map((s) => (
          <li key={s.id}>
            <RouteRow
              data-testid="card-sibling"
              tone={s.kind}
              icon={<HotspotIcon kind={s.kind} />}
              name={s.name}
              detail={awayLine(s, hotspot)}
              onClick={() => onSibling(s.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
