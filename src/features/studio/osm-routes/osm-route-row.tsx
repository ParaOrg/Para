import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import { MODE_LABELS, OsmModeIcon } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { ClippedIcon } from './osm-table-icons';

interface OsmRouteRowProps {
  route: OsmRouteSummary;
  /** Its drawer is open. */
  isSelected: boolean;
  onOpen: (routeId: number) => void;
}

/** The cells' shared look: one line, Figma's 14/20. */
const CELL = 'px-2 text-sm/5 whitespace-nowrap first:pl-4 last:pr-4';
/** "Needs work" words: Figma's special/orange/fill, which has no token yet (orange-800). */
const NEEDS_WORK_TEXT = 'font-medium text-orange-800';

/**
 * One OSM route in the table (Figma's TableRow, 4996:2799): its mode, ref, name over "from → to",
 * network, last edit, version, gaps and stops. A clipped route says so under its name, words and
 * icon (answer 4). Edited by and In Para wait for their data (phases 5 and 6). Its name is the
 * button that opens its drawer, and a press anywhere on the row presses it.
 */
export function OsmRouteRow({ route, isSelected, onOpen }: OsmRouteRowProps) {
  const fromTo = [route.from, route.to].filter(Boolean).join(' → ');
  return (
    <tr
      className={cn(
        'relative h-15 border-b border-neutral-150 last:border-b-0',
        isSelected ? 'bg-parabrand-50' : 'hover:bg-surface-tertiary',
      )}
    >
      <td className={CELL}>
        <span className="flex items-center gap-2 font-medium text-content-primary">
          <OsmModeIcon kind={route.kind} />
          {MODE_LABELS[route.kind]}
        </span>
      </td>
      <td className={CELL}>
        {route.ref && (
          <span className="rounded-md bg-neutral-50 px-1.5 font-semibold text-content-primary">
            {route.ref}
          </span>
        )}
      </td>
      <td className={`${CELL} max-w-0`}>
        <button
          type="button"
          aria-expanded={isSelected}
          onClick={() => onOpen(route.id)}
          className="block max-w-full truncate text-left font-semibold text-content-primary after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-content-primary"
        >
          {route.name || `Relation ${route.id}`}
        </button>
        <p className="flex items-center gap-2 text-xs/4 text-content-quaternary">
          {fromTo && <span className="truncate">{fromTo}</span>}
          {route.isClipped && (
            <span className={`flex shrink-0 items-center gap-0.5 ${NEEDS_WORK_TEXT}`}>
              <span aria-hidden className="size-3.5 *:size-full">
                <ClippedIcon />
              </span>
              Clipped
            </span>
          )}
        </p>
      </td>
      <td className={`${CELL} max-w-37.5 truncate text-content-tertiary`}>{route.network}</td>
      <td className={`${CELL} text-content-tertiary`}>{formatDay(route.lastEdit)}</td>
      <td className={`${CELL} text-content-quaternary`}>v{route.version}</td>
      <td className={CELL}>
        {route.gapCount > 0 ? (
          <span className={NEEDS_WORK_TEXT}>
            {route.gapCount} {route.gapCount === 1 ? 'gap' : 'gaps'}
          </span>
        ) : (
          <span className="text-content-quaternary">
            <span aria-hidden>—</span>
            <span className="sr-only">No gaps</span>
          </span>
        )}
      </td>
      <td className={CELL}>
        {route.stopCount > 0 ? (
          <span className="text-content-tertiary">{route.stopCount}</span>
        ) : (
          <span className={NEEDS_WORK_TEXT}>No stops</span>
        )}
      </td>
    </tr>
  );
}
