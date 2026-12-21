import { foldForSearch } from '@/features/routes/model/place-search';

import { addDays } from './osm-dates';
import { inParaOf } from './osm-in-para';
import type { OsmRouteSummary } from './osm-route-schema';
import type { EditedFilter, NeedsWork, OsmTableQuery } from './osm-table-query';
import type { DrawnRoutesByRelation } from '../data/osm-route-links-read';

/** A filter the counts leave out, so each facet counts what choosing it would show. */
export type OwnFacet = 'mode' | 'needsWork' | 'networks' | 'inPara';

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
  drawn: DrawnRoutesByRelation | null,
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
  // Until the links are read the filter cannot be applied; the table says so instead of rows.
  if (own !== 'inPara' && drawn && query.inPara.length > 0) {
    if (!query.inPara.includes(inParaOf(route.id, drawn))) return false;
  }
  return answers(route, terms);
}

/**
 * The routes the table lists for a query, today being this Manila day, with which routes are drawn
 * in Para (null until read). Given a facet, its own filter is left out, for its counts.
 */
export function filterRoutes(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawn: DrawnRoutesByRelation | null = null,
  own: OwnFacet | null = null,
): OsmRouteSummary[] {
  const bounds = editedBounds(query.edited, today);
  const terms = searchTermsOf(query.search);
  return routes.filter((route) => keeps(route, query, terms, bounds, drawn, own));
}
