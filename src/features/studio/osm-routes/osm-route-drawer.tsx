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
import { OsmNeedsWork } from './osm-needs-work';
import { OsmRouteDetails } from './osm-route-details';
import { MODE_LABELS, ModeTile } from './osm-route-modes';
import type { OsmRouteSummary } from './osm-route-schema';
import { needsWorkText, osmRouteEnds, osmRouteName } from './osm-route-words';
import { useOsmRouteQuery } from './use-osm-route-query';

interface OsmRouteDrawerProps {
  summary: OsmRouteSummary;
  /** Which routes are drawn in Para: the badge and the In Para row. */
  drawnState: DrawnState;
  extractAt: string;
  onClose: () => void;
}

/**
 * One OSM route's own panel (Figma 71:1110), over the table's right side, which keeps its width; a
 * phone's whole page. Not modal: a labelled panel beside the table, whose rows, filters and search
 * keep working. The focus moves into it as it opens and back to the row as it closes (✕ or
 * Escape). The route's own file is read for its sketch and gaps.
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
  const detail = [MODE_LABELS[summary.kind], osmRouteEnds(summary)].filter(Boolean).join(' · ');

  return (
    <aside
      ref={ref}
      aria-labelledby={titleId}
      tabIndex={-1}
      className="absolute inset-0 z-40 flex flex-col gap-4 overflow-y-auto bg-para-surface-default p-4 font-sn-pro focus:outline-none sm:left-auto sm:w-106 sm:border-l sm:border-para-border-subtle sm:p-5 sm:shadow-large"
    >
      <div className="flex items-center gap-3">
        <ModeTile kind={summary.kind} size="title" />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg/6.5 font-bold wrap-anywhere text-para-text-primary">
            {osmRouteName(summary)}
          </h2>
          <p className="text-sm/5 wrap-anywhere text-para-text-secondary">{detail}</p>
        </div>
        <IconButton
          variant="plain"
          size="small"
          icon={<CloseIcon />}
          label="Close"
          onClick={onClose}
        />
      </div>
      {(isInParaKnown || needsWork) && (
        <div className="flex flex-wrap items-center gap-2">
          {isInParaKnown && <OsmInParaBadge inPara={inPara} />}
          {needsWork && <OsmNeedsWork>{needsWork}</OsmNeedsWork>}
        </div>
      )}
      <OsmDrawerActions routeId={summary.id} />
      <OsmDrawerSketch
        summary={summary}
        route={route.data ?? null}
        isError={route.isError}
        onRetry={() => void route.refetch()}
      />
      <OsmRouteDetails summary={summary} route={route.data ?? null} drawnState={drawnState} />
      <OsmCredit extractAt={extractAt} size="panel" />
    </aside>
  );
}
