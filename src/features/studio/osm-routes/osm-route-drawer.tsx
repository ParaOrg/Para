import { useId, useRef } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useDialogFocus } from '@/shared/hooks/use-dialog-focus';
import { useEscape } from '@/shared/hooks/use-escape';
import { CloseIcon } from '@/shared/ui/route-icons';

import { OsmCredit } from './osm-credit';
import { OsmDrawerActions } from './osm-drawer-actions';
import { OsmDrawerSketch } from './osm-drawer-sketch';
import { inParaStateOf, type DrawnState } from './osm-in-para';
import { OsmInParaBadge } from './osm-in-para-badge';
import { OsmRouteDetails } from './osm-route-details';
import { MODE_LABELS, OsmModeIcon } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { needsWorkOf } from './osm-table-filter';
import { useOsmRouteQuery } from './use-osm-route-query';

interface OsmRouteDrawerProps {
  summary: OsmRouteSummary;
  /** Which routes are drawn in Para: the badge and the In Para row. */
  drawnState: DrawnState;
  extractAt: string;
  onClose: () => void;
}

/** "Needs work · 2 gaps, no stops", or null for a route that needs none. */
function needsWorkText(summary: OsmRouteSummary): string | null {
  const reasons = needsWorkOf(summary).map((reason) => {
    if (reason === 'gaps') return `${summary.gapCount} ${summary.gapCount === 1 ? 'gap' : 'gaps'}`;
    return reason === 'no-stops' ? 'no stops' : 'clipped';
  });
  return reasons.length === 0 ? null : `Needs work · ${reasons.join(', ')}`;
}

/**
 * One OSM route's details (4998:3111), over the table's right side, which keeps its width. Not
 * modal: a labelled panel beside the table, whose rows, filters and search keep working. The
 * focus moves into it as it opens and back to the row as it closes (✕ or Escape). It stands in the
 * box under the switch's band, beside the scrolling table, so its top is the band's bottom. The
 * route's own file is read for its sketch and gaps. Its shadow, Figma's -8 0 32 at 10%, is bound
 * to no effect style: shadow-large, the nearest, is used.
 */
export function OsmRouteDrawer({ summary, drawnState, extractAt, onClose }: OsmRouteDrawerProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const route = useOsmRouteQuery(summary.id);
  useDialogFocus(ref, false);
  useEscape(onClose);
  const needsWork = needsWorkText(summary);
  const inPara = inParaStateOf(summary.id, drawnState);
  const isInParaKnown = inPara === 'yes' || inPara === 'no';
  const fromTo = [summary.from, summary.to].filter(Boolean).join(' → ');

  return (
    <aside
      ref={ref}
      aria-labelledby={titleId}
      tabIndex={-1}
      className="absolute inset-y-0 right-0 z-40 flex w-120 flex-col gap-5 overflow-y-auto border-l border-stroke-secondary bg-bg-surface px-6 py-5 shadow-large focus:outline-none"
    >
      <div className="flex items-center gap-2">
        <OsmModeIcon kind={summary.kind} />
        {summary.ref && (
          <span className="rounded-md bg-neutral-2 px-1.5 text-sm/5 font-semibold text-text-primary">
            {summary.ref}
          </span>
        )}
        <p className="flex-1 text-xs/4 font-medium text-text-tertiary">
          {MODE_LABELS[summary.kind]} · OSM relation
        </p>
        <IconButton
          variant="plain"
          size="small"
          icon={<CloseIcon />}
          label="Close"
          onClick={onClose}
        />
      </div>
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-xl/7 font-bold text-text-primary">
          {summary.name || `Relation ${summary.id}`}
        </h2>
        {fromTo && <p className="text-sm/5 text-text-tertiary">{fromTo}</p>}
        {(isInParaKnown || needsWork) && (
          <div className="mt-0.5 flex items-center gap-1.5">
            {isInParaKnown && <OsmInParaBadge inPara={inPara} />}
            {needsWork && (
              <p className="rounded-full bg-special-orange-surface px-2 py-0.75 text-xs/4 font-semibold text-special-orange-fill">
                {needsWork}
              </p>
            )}
          </div>
        )}
      </div>
      <OsmDrawerActions routeId={summary.id} />
      <OsmDrawerSketch
        summary={summary}
        route={route.data ?? null}
        isError={route.isError}
        onRetry={() => void route.refetch()}
      />
      <OsmRouteDetails summary={summary} route={route.data ?? null} drawnState={drawnState} />
      <OsmCredit extractAt={extractAt} />
    </aside>
  );
}
