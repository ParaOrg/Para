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

/** "Needs work" words: Figma's special/orange/fill. */
const NEEDS_WORK_TEXT = 'text-special-orange-fill';

/** "82 m and 140 m": each gap's width, as the route's file measures it. */
function gapWidths(route: OsmRoute): string {
  const widths = route.gaps.map((gap) => `${Math.round(gap.metres).toLocaleString('en-US')} m`);
  return widths.length <= 1
    ? widths.join('')
    : `${widths.slice(0, -1).join(', ')} and ${widths.at(-1)}`;
}

/**
 * The drawer's facts (4998:3621): the relation (a link to it on osm.org), its version and last
 * edit, network, operator, ends, stops, gaps, whether it was clipped, and the Para routes it was
 * drawn as. A gap is given by its width: the files hold no street to name it by. Edited by waits
 * for its data.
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
          className="text-para-text-action underline"
        >
          {summary.id}
        </a>
      ),
    },
    { term: 'Version', value: `v${summary.version} · edited ${formatDay(summary.lastEdit)}` },
    { term: 'Network', value: summary.network || '—' },
    { term: 'Operator', value: summary.operator || '—' },
    { term: 'From', value: summary.from || '—' },
    { term: 'To', value: summary.to || '—' },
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
          : `${summary.gapCount}${route && route.gaps.length > 0 ? ` — ${gapWidths(route)}` : ''}`,
      isNeedsWork: summary.gapCount > 0,
    },
    {
      term: 'Clipped',
      value: summary.isClipped
        ? 'Yes — the route runs on past the map’s area'
        : 'No — the whole route is inside the map’s area',
    },
    { term: 'In Para', value: <InParaValue relationId={summary.id} drawnState={drawnState} /> },
  ];
  return (
    <dl className="flex flex-col">
      {rows.map(({ term, value, isNeedsWork = false }) => (
        <div key={term} className="flex gap-3 border-b border-stroke-default py-2 text-sm/5">
          <dt className="w-32.5 shrink-0 text-text-tertiary">{term}</dt>
          <dd
            className={cn(
              'min-w-0 flex-1 font-medium break-words',
              isNeedsWork ? NEEDS_WORK_TEXT : 'text-text-primary',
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
  if (drawnState.status === 'loading') return <span className="text-text-tertiary">Checking…</span>;
  if (drawnState.status === 'error') {
    return <span className="text-text-tertiary">Couldn’t check</span>;
  }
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
