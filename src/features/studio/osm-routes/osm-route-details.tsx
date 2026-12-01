import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { formatDay } from './osm-dates';
import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';

interface OsmRouteDetailsProps {
  summary: OsmRouteSummary;
  /** The route's own file, for each gap's width; null while it is read or when it failed. */
  route: OsmRoute | null;
}

/** "Needs work" words: Figma's special/orange/fill, which has no token yet (orange-800). */
const NEEDS_WORK_TEXT = 'text-orange-800';

/** "82 m and 140 m": each gap's width, as the route's file measures it. */
function gapWidths(route: OsmRoute): string {
  const widths = route.gaps.map((gap) => `${Math.round(gap.metres).toLocaleString('en-US')} m`);
  return widths.length <= 1
    ? widths.join('')
    : `${widths.slice(0, -1).join(', ')} and ${widths.at(-1)}`;
}

/**
 * The drawer's facts (4998:3621): the relation (a link to it on osm.org), its version and last
 * edit, network, operator, ends, stops, gaps and whether it was clipped. A gap is given by its
 * width: the files hold no street to name it by. Edited by and In Para wait for their data.
 */
export function OsmRouteDetails({ summary, route }: OsmRouteDetailsProps) {
  const rows: { term: string; value: ReactNode; isNeedsWork?: boolean }[] = [
    {
      term: 'Relation',
      value: (
        <a
          href={`https://www.openstreetmap.org/relation/${summary.id}`}
          target="_blank"
          rel="noreferrer"
          className="text-parabrand-800 underline"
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
  ];
  return (
    <dl className="flex flex-col">
      {rows.map(({ term, value, isNeedsWork = false }) => (
        <div key={term} className="flex gap-3 border-b border-neutral-150 py-2 text-sm/5">
          <dt className="w-32.5 shrink-0 text-content-quaternary">{term}</dt>
          <dd
            className={cn(
              'min-w-0 flex-1 font-medium break-words',
              isNeedsWork ? NEEDS_WORK_TEXT : 'text-content-primary',
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
