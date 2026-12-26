import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import type { InParaState } from './osm-in-para';
import { OsmInParaBadge } from './osm-in-para-badge';
import { MODE_LABELS, OsmModeIcon } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { ClippedIcon } from './osm-table-icons';

interface OsmRouteRowProps {
  route: OsmRouteSummary;
  /** Whether it is drawn in Para, or still being read, or unknown (the read failed). */
  inPara: InParaState;
  /** Its drawer is open. */
  isSelected: boolean;
  onOpen: (routeId: number) => void;
}

/** The cells' shared look: one line, Figma's 14/20. */
const CELL = 'px-2 text-sm/5 whitespace-nowrap first:pl-4 last:pr-4';
/** "Needs work" words: Figma's special/orange/fill. */
const NEEDS_WORK_TEXT = 'font-medium text-special-orange-fill';

/**
 * One OSM route in the table (Figma's TableRow, 4996:2799): its mode, ref, name over "from → to",
 * network, last edit, version, gaps, stops and whether it is in Para. A clipped route says so
 * under its name, words and icon. The table has no Edited by column (mapper names are asked one
 * route at a time). Its name is the button that opens its drawer, and a
 * press anywhere on the row presses it; the open one is marked current.
 */
export function OsmRouteRow({ route, inPara, isSelected, onOpen }: OsmRouteRowProps) {
  const fromTo = [route.from, route.to].filter(Boolean).join(' → ');
  return (
    <tr
      className={cn(
        'relative h-15 border-b border-stroke-default last:border-b-0',
        isSelected ? 'bg-para-surface-selected' : 'hover:bg-bg-fill-secondary',
      )}
    >
      <td className={CELL}>
        <span className="flex items-center gap-2 font-medium text-text-primary">
          <OsmModeIcon kind={route.kind} />
          {MODE_LABELS[route.kind]}
        </span>
      </td>
      <td className={CELL}>
        {route.ref && (
          <span className="rounded-md bg-para-surface-sunken px-1.5 font-semibold text-text-primary">
            {route.ref}
          </span>
        )}
      </td>
      <td className={`${CELL} max-w-0`}>
        <button
          type="button"
          aria-current={isSelected ? 'true' : undefined}
          onClick={() => onOpen(route.id)}
          className="block max-w-full truncate text-left font-semibold text-text-primary after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-para-border-focus"
        >
          {route.name || `Relation ${route.id}`}
        </button>
        <p className="flex items-center gap-2 text-xs/4 text-text-tertiary">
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
      <td className={`${CELL} max-w-37.5 truncate text-text-secondary`}>{route.network}</td>
      <td className={`${CELL} text-text-secondary`}>{formatDay(route.lastEdit)}</td>
      <td className={`${CELL} text-text-tertiary`}>v{route.version}</td>
      <td className={CELL}>
        {route.gapCount > 0 ? (
          <span className={NEEDS_WORK_TEXT}>
            {route.gapCount} {route.gapCount === 1 ? 'gap' : 'gaps'}
          </span>
        ) : (
          <span className="text-text-tertiary">
            <span aria-hidden>—</span>
            <span className="sr-only">No gaps</span>
          </span>
        )}
      </td>
      <td className={CELL}>
        {route.stopCount > 0 ? (
          <span className="text-text-secondary">{route.stopCount}</span>
        ) : (
          <span className={NEEDS_WORK_TEXT}>No stops</span>
        )}
      </td>
      <td className={CELL}>
        <InParaCell inPara={inPara} />
      </td>
    </tr>
  );
}

interface InParaCellProps {
  inPara: InParaState;
}

/** The In Para cell: its badge, a grey bar while the links are read, or a dash if they failed. */
function InParaCell({ inPara }: InParaCellProps) {
  if (inPara === 'loading') {
    return (
      <span className="block h-2.5 w-16 rounded-full bg-bg-fill-secondary motion-safe:animate-pulse">
        <span className="sr-only">Checking</span>
      </span>
    );
  }
  if (inPara === 'unknown') {
    return (
      <span className="text-text-tertiary">
        <span aria-hidden>—</span>
        <span className="sr-only">Unknown</span>
      </span>
    );
  }
  return <OsmInParaBadge inPara={inPara} />;
}
