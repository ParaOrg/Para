import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import type { InParaState } from './osm-in-para';
import { OsmInParaMark } from './osm-in-para-badge';
import { OsmNeedsWork } from './osm-needs-work';
import { MODE_LABELS, ModeTile } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { COMPUTER_ONLY } from './osm-route-table';
import { gapsText, osmRouteEnds, osmRouteName } from './osm-route-words';

export interface OsmRouteItemProps {
  route: OsmRouteSummary;
  /** Whether it is drawn in Para, or still being read, or unknown (the read failed). */
  inPara: InParaState;
  /** Its own panel is open. */
  isSelected: boolean;
  onOpen: (routeId: number) => void;
}

/** The cells' shared look: one line, Figma's 14/20. */
const CELL = 'px-2 text-sm/5 whitespace-nowrap text-para-text-primary first:pl-4 last:pr-4';

/**
 * One OSM route in the table (Figma 71:9): its vehicle, its name over its mode and ends, its ref,
 * last edit, gaps, stops and whether it is in Para. Its name is the button that opens its own
 * panel, and a press anywhere on the row presses it; the open one is marked current.
 */
export function OsmRouteRow({ route, inPara, isSelected, onOpen }: OsmRouteItemProps) {
  const detail = [MODE_LABELS[route.kind], osmRouteEnds(route), route.isClipped && 'Clipped']
    .filter(Boolean)
    .join(' · ');
  return (
    <tr
      className={cn(
        'relative h-14.5 border-b border-para-border-subtle last:border-b-0',
        isSelected ? 'bg-para-surface-selected' : 'hover:bg-para-surface-hover',
      )}
    >
      <td className={`${CELL} max-w-0`}>
        <span className="flex items-center gap-3">
          <ModeTile kind={route.kind} size="row" />
          <span className="min-w-0 flex-1">
            <button
              type="button"
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => onOpen(route.id)}
              className="block max-w-full truncate text-left font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-para-border-focus"
            >
              {osmRouteName(route)}
            </button>
            <span className="block truncate text-para-text-secondary">{detail}</span>
          </span>
        </span>
      </td>
      <td className={cn(CELL, 'max-w-0 truncate', COMPUTER_ONLY)}>
        {route.ref || (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">None</span>
          </>
        )}
      </td>
      <td className={CELL}>{formatDay(route.lastEdit)}</td>
      <td className={CELL}>
        {route.gapCount > 0 ? <OsmNeedsWork>{gapsText(route.gapCount)}</OsmNeedsWork> : 'No gaps'}
      </td>
      <td className={cn(CELL, COMPUTER_ONLY)}>
        {route.stopCount > 0 ? route.stopCount : <OsmNeedsWork>No stops</OsmNeedsWork>}
      </td>
      <td className={CELL}>
        <OsmInParaMark inPara={inPara} />
      </td>
    </tr>
  );
}
