import { foldForSearch } from '@/features/routes/model/place-search';

import { addDays } from './osm-dates';
import type { OsmRouteKind, OsmRouteSummary } from './osm-route-schema';
import type { EditedFilter, ModeTab, NeedsWork, OsmTableQuery } from './osm-table-query';
import { compareText } from './osm-table-sort';

/** What the facets count, each under the other filters. */
export interface FacetCounts {
  needsWork: Record<NeedsWork, number>;
  networks: readonly { network: string; count: number }[];
}

/** A filter the counts leave out, so each facet counts what choosing it would show. */
type OwnFacet = 'mode' | 'needsWork' | 'networks';

/** The first and last Manila day the Last edited filter keeps, or null for any day. */
export function editedBounds(
  edited: EditedFilter,
  today: string,
): { from: string; to: string } | null {
  if (edited.kind === 'any') return null;
  if (edited.kind === 'range') return { from: edited.from, to: edited.to };
  if (edited.preset === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  // Today is one of the days: the last 30 start 29 days back.
  return { from: addDays(today, edited.preset === '30d' ? -29 : -89), to: today };
}

/** Why a route needs work, in the facet's order. */
export function needsWorkOf(route: OsmRouteSummary): NeedsWork[] {
  return [
    ...(route.gapCount > 0 ? ['gaps' as const] : []),
    ...(route.stopCount === 0 ? ['no-stops' as const] : []),
    ...(route.isClipped ? ['clipped' as const] : []),
  ];
}

/** A search, folded once for every route it is tried on; null for no search. */
interface SearchTerms {
  words: string[];
  relationId: number | null;
}

function searchTermsOf(search: string): SearchTerms | null {
  const folded = foldForSearch(search.trim());
  if (folded === '') return null;
  const id = /^r?(\d+)$/i.exec(search.trim());
  return { words: folded.split(/\s+/), relationId: id ? Number(id[1]) : null };
}

/** Each route's words, folded the first time a search reads them: the index's rows are kept. */
const FOLDED_TEXT = new WeakMap<OsmRouteSummary, string>();

function foldedTextOf(route: OsmRouteSummary): string {
  const kept = FOLDED_TEXT.get(route);
  if (kept !== undefined) return kept;
  const text = foldForSearch(
    [route.name, route.ref, route.from, route.to, route.operator, route.network].join(' '),
  );
  FOLDED_TEXT.set(route, text);
  return text;
}

function answers(route: OsmRouteSummary, terms: SearchTerms | null): boolean {
  if (!terms || terms.relationId === route.id) return true;
  const text = foldedTextOf(route);
  return terms.words.every((word) => text.includes(word));
}

/**
 * Whether a route answers the search: its name, ref, from, to, operator or network holds the
 * words, case and accents aside, or the search is its relation id ("10183711", "r10183711").
 */
export function matchesSearch(route: OsmRouteSummary, search: string): boolean {
  return answers(route, searchTermsOf(search));
}

function keeps(
  route: OsmRouteSummary,
  query: OsmTableQuery,
  terms: SearchTerms | null,
  bounds: { from: string; to: string } | null,
  own: OwnFacet | null,
): boolean {
  if (own !== 'mode' && query.mode !== 'all' && route.kind !== query.mode) return false;
  if (bounds && (route.lastEdit < bounds.from || route.lastEdit > bounds.to)) return false;
  if (own !== 'networks' && query.networks.length > 0 && !query.networks.includes(route.network))
    return false;
  if (own !== 'needsWork' && query.needsWork.length > 0) {
    const reasons = needsWorkOf(route);
    if (!query.needsWork.some((reason) => reasons.includes(reason))) return false;
  }
  return answers(route, terms);
}

/** The routes the table lists for a query, today being this Manila day. */
export function filterRoutes(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  own: OwnFacet | null = null,
): OsmRouteSummary[] {
  const bounds = editedBounds(query.edited, today);
  const terms = searchTermsOf(query.search);
  return routes.filter((route) => keeps(route, query, terms, bounds, own));
}

/** Each tab's count: the routes every other filter keeps, by mode. */
export function modeCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
): Record<ModeTab, number> {
  const kept = filterRoutes(routes, query, today, 'mode');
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
): Record<NeedsWork, number> {
  const kept = filterRoutes(routes, query, today, 'needsWork').map(needsWorkOf);
  const count = (reason: NeedsWork) => kept.filter((reasons) => reasons.includes(reason)).length;
  return { gaps: count('gaps'), 'no-stops': count('no-stops'), clipped: count('clipped') };
}

/** Every network with its count under every other filter, most first; a chosen one is kept. */
export function networkCounts(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
): { network: string; count: number }[] {
  const counts = new Map<string, number>(query.networks.map((network) => [network, 0]));
  for (const route of filterRoutes(routes, query, today, 'networks')) {
    counts.set(route.network, (counts.get(route.network) ?? 0) + 1);
  }
  return [...counts]
    .map(([network, count]) => ({ network, count }))
    .sort((a, b) => b.count - a.count || compareText(a.network, b.network));
}
