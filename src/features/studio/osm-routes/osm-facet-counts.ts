import { inParaOf } from './osm-in-para';
import type { OsmRouteKind, OsmRouteSummary } from './osm-route-schema';
import { filterRoutes, needsWorkOf } from './osm-table-filter';
import type { InPara, ModeTab, NeedsWork, OsmTableQuery } from './osm-table-query';
import { compareText } from './osm-table-sort';
import type { DrawnRoutesByRelation } from '../data/osm-route-links-read';

/*
 * What each count tab and facet value would show if chosen: the routes every other filter keeps.
 */

/** What the facets count, each under the other filters. */
export interface FacetCounts {
  needsWork: Record<NeedsWork, number>;
  networks: readonly { network: string; count: number }[];
  inPara: InParaCounts;
}

/** The In Para facet's counts, once the links are read. */
export type InParaCounts =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'ready'; counts: Record<InPara, number> };

/** Each tab's count: the routes every other filter keeps, by mode. */
export function modeCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawn: DrawnRoutesByRelation | null = null,
): Record<ModeTab, number> {
  const kept = filterRoutes(routes, query, today, drawn, 'mode');
  const count = (kind: OsmRouteKind) => kept.filter((route) => route.kind === kind).length;
  return {
    all: kept.length,
    jeepney: count('jeepney'),
    uv: count('uv'),
    bus: count('bus'),
    rail: count('rail'),
  };
}

/** Each "Needs work" reason's count, under every other filter. */
export function needsWorkCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawn: DrawnRoutesByRelation | null = null,
): Record<NeedsWork, number> {
  const kept = filterRoutes(routes, query, today, drawn, 'needsWork').map(needsWorkOf);
  const count = (reason: NeedsWork) => kept.filter((reasons) => reasons.includes(reason)).length;
  return { gaps: count('gaps'), 'no-stops': count('no-stops'), clipped: count('clipped') };
}

/** Every network with its count under every other filter, most first; a chosen one is kept. */
export function networkCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawn: DrawnRoutesByRelation | null = null,
): { network: string; count: number }[] {
  const counts = new Map<string, number>(query.networks.map((network) => [network, 0]));
  for (const route of filterRoutes(routes, query, today, drawn, 'networks')) {
    counts.set(route.network, (counts.get(route.network) ?? 0) + 1);
  }
  return [...counts]
    .map(([network, count]) => ({ network, count }))
    .sort((a, b) => b.count - a.count || compareText(a.network, b.network));
}

/** How many routes are drawn in Para and how many are not, under every other filter. */
export function inParaCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawn: DrawnRoutesByRelation,
): Record<InPara, number> {
  const kept = filterRoutes(routes, query, today, drawn, 'inPara');
  const yes = kept.filter((route) => inParaOf(route.id, drawn) === 'yes').length;
  return { yes, no: kept.length - yes };
}
