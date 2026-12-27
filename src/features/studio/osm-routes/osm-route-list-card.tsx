import { ChevronLeftIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import { OsmInParaMark } from './osm-in-para-badge';
import { OsmNeedsWork } from './osm-needs-work';
import { MODE_LABELS, ModeTile } from './osm-route-modes';
import type { OsmRouteItemProps } from './osm-route-row';
import { needsWorkText, osmRouteName } from './osm-route-words';

/**
 * One OSM route on a phone, a card in the table's place (Figma 71:659): the whole of it opens the
 * route. Its words may break, so a long name is read whole.
 */
export function OsmRouteListCard({ route, inPara, isSelected, onOpen }: OsmRouteItemProps) {
  const needsWork = needsWorkText(route);
  const detail = [MODE_LABELS[route.kind], route.ref, formatDay(route.lastEdit)]
    .filter(Boolean)
    .join(' · ');
  return (
    <li
      className={cn(
        'relative flex flex-col gap-2 rounded-xl border border-para-border-subtle p-3',
        isSelected ? 'bg-para-surface-selected' : 'active:bg-para-surface-hover',
      )}
    >
      <span className="flex items-center gap-3">
        <ModeTile kind={route.kind} size="card" />
        <span className="min-w-0 flex-1 text-sm/5">
          <button
            type="button"
            aria-current={isSelected ? 'true' : undefined}
            onClick={() => onOpen(route.id)}
            className="block text-left font-semibold wrap-anywhere text-para-text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-para-border-focus"
          >
            {osmRouteName(route)}
          </button>
          <span className="block wrap-anywhere text-para-text-secondary">{detail}</span>
        </span>
        <span
          aria-hidden
          className="size-4 shrink-0 rotate-180 text-para-icon-secondary *:size-full"
        >
          <ChevronLeftIcon />
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <OsmInParaMark inPara={inPara} />
        {needsWork && <OsmNeedsWork>{needsWork}</OsmNeedsWork>}
      </span>
    </li>
  );
}
