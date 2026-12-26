import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import { drawnRoutesOf, type DrawnState } from './osm-in-para';
import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';

interface OsmRouteDetailsProps {
  summary: OsmRouteSummary;
  /** The route's own file, for each gap's width; null while it is read or when it failed. */
  route: OsmRoute | null;
  /** Which routes are drawn in Para, for the In Para row. */
  drawnState: DrawnState;
}

/** "82 m and 140 m": each gap's width, as the route's file measures it. */
function gapWidths(route: OsmRoute): string {
  const widths = route.gaps.map((gap) => `${Math.round(gap.metres).toLocaleString('en-US')} m`);
  return widths.length <= 1
    ? widths.join('')
    : `${widths.slice(0, -1).join(', ')} and ${widths.at(-1)}`;
}

/**
 * The route's facts (Figma 71:1110): the relation (a link to it on osm.org), its version and last
 * edit, network, operator, stops, gaps, whether it was clipped, and the Para routes it was drawn
 * as. A gap is given by its width: the files hold no street to name it by.
 */
export function OsmRouteDetails({ summary, route, drawnState }: OsmRouteDetailsProps) {
  const rows: { term: string; value: ReactNode; isNeedsWork?: boolean }[] = [
    {
      term: 'Relation',
      value: (
        <a
          href={`https://www.openstreetmap.org/relation/${summary.id}`}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          {summary.id}
        </a>
      ),
    },
    { term: 'Version', value: `v${summary.version} · edited ${formatDay(summary.lastEdit)}` },
    { term: 'Network', value: summary.network || '—' },
    { term: 'Operator', value: summary.operator || '—' },
    {
      term: 'Stops',
      value: summary.stopCount > 0 ? summary.stopCount : 'None',
      isNeedsWork: summary.stopCount === 0,
    },
    {
      term: 'Gaps',
      value:
        summary.gapCount === 0
          ? 'None'
          : `${summary.gapCount}${route && route.gaps.length > 0 ? `, of ${gapWidths(route)}` : ''}`,
      isNeedsWork: summary.gapCount > 0,
    },
    {
      term: 'Clipped',
      value: summary.isClipped ? 'Yes, the route runs on past the map’s area' : 'No',
      isNeedsWork: summary.isClipped,
    },
    { term: 'In Para', value: <InParaValue relationId={summary.id} drawnState={drawnState} /> },
  ];
  return (
    <dl className="flex flex-col gap-2 text-sm/5">
      {rows.map(({ term, value, isNeedsWork = false }) => (
        <div key={term} className="flex gap-3">
          <dt className="w-22 shrink-0 text-para-text-secondary">{term}</dt>
          <dd
            className={cn(
              'min-w-0 flex-1 wrap-anywhere',
              isNeedsWork ? 'font-semibold text-para-text-warning' : 'text-para-text-primary',
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface InParaValueProps {
  relationId: number;
  drawnState: DrawnState;
}

/** "Not yet drawn", or "Drawn as" each Para route on its own line; said while read or if failed. */
function InParaValue({ relationId, drawnState }: InParaValueProps) {
  if (drawnState.status === 'loading') return 'Checking';
  if (drawnState.status === 'error') return 'Couldn’t check';
  const drawn = drawnRoutesOf(relationId, drawnState.drawn);
  if (drawn.length === 0) return 'Not yet drawn';
  return (
    <ul>
      {drawn.map(({ routeId, name }) => (
        <li key={routeId}>Drawn as {name}</li>
      ))}
    </ul>
  );
}
