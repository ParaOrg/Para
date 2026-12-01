import { useId, useRef } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useDialogFocus } from '@/shared/hooks/use-dialog-focus';
import { useEscape } from '@/shared/hooks/use-escape';
import { useTabLoop } from '@/shared/hooks/use-tab-loop';
import { CloseIcon } from '@/shared/ui/route-icons';

import { OsmCredit } from './osm-credit';
import { OsmDrawerActions } from './osm-drawer-actions';
import { OsmDrawerSketch } from './osm-drawer-sketch';
import { OsmRouteDetails } from './osm-route-details';
import { MODE_LABELS, OsmModeIcon } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { needsWorkOf } from './osm-table-filter';
import { useOsmRouteQuery } from './use-osm-route-query';

interface OsmRouteDrawerProps {
  summary: OsmRouteSummary;
  extractAt: string;
  onClose: () => void;
}

const TAB_STOPS = 'a[href], button:not([disabled])';

/** "Needs work · 2 gaps, no stops", or null for a route that needs none. */
function needsWorkText(summary: OsmRouteSummary): string | null {
  const reasons = needsWorkOf(summary).map((reason) => {
    if (reason === 'gaps') return `${summary.gapCount} ${summary.gapCount === 1 ? 'gap' : 'gaps'}`;
    return reason === 'no-stops' ? 'no stops' : 'clipped';
  });
  return reasons.length === 0 ? null : `Needs work · ${reasons.join(', ')}`;
}

/**
 * One OSM route's details (4998:3111), over the table's right side, which keeps its width
 * (answer 2). A dialog: the focus moves into it, Tab stays inside, Escape and ✕ close it, and the
 * focus goes back to the row that opened it. The route's own file is read for its sketch and gaps.
 * Its shadow is Figma's -8 0 32 at 10%, which has no token: shadow-large stands in.
 */
export function OsmRouteDrawer({ summary, extractAt, onClose }: OsmRouteDrawerProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const route = useOsmRouteQuery(summary.id);
  useDialogFocus(ref, false);
  useTabLoop(ref, TAB_STOPS);
  useEscape(onClose);
  const needsWork = needsWorkText(summary);
  const fromTo = [summary.from, summary.to].filter(Boolean).join(' → ');

  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="fixed top-14 right-0 bottom-0 z-40 flex w-120 flex-col gap-5 overflow-y-auto border-l border-border-primary bg-surface px-6 py-5 shadow-large focus:outline-none"
    >
      <div className="flex items-center gap-2">
        <OsmModeIcon kind={summary.kind} />
        {summary.ref && (
          <span className="rounded-md bg-neutral-50 px-1.5 text-sm/5 font-semibold text-content-primary">
            {summary.ref}
          </span>
        )}
        <p className="flex-1 text-xs/4 font-medium text-content-quaternary">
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
        <h2 id={titleId} className="text-xl/7 font-bold text-content-primary">
          {summary.name || `Relation ${summary.id}`}
        </h2>
        {fromTo && <p className="text-sm/5 text-content-quaternary">{fromTo}</p>}
        {needsWork && (
          <p className="mt-0.5 w-fit rounded-full bg-orange-100 px-2 py-0.75 text-xs/4 font-semibold text-orange-800">
            {needsWork}
          </p>
        )}
      </div>
      <OsmDrawerActions routeId={summary.id} />
      <OsmDrawerSketch
        summary={summary}
        route={route.data ?? null}
        isError={route.isError}
        onRetry={() => void route.refetch()}
      />
      <OsmRouteDetails summary={summary} route={route.data ?? null} />
      <OsmCredit extractAt={extractAt} />
    </aside>
  );
}
