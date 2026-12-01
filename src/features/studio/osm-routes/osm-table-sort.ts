import type { OsmRouteSummary } from './osm-route-schema';
import type { OsmTableSort, SortKey } from './osm-table-query';

type Compare = (a: OsmRouteSummary, b: OsmRouteSummary) => number;

/** One collator for every comparison: localeCompare with options builds one a call. */
const COLLATOR = new Intl.Collator('en', { numeric: true });

/** Two words in the table's order, by the English collator: "T2" before "T10". */
export function compareText(a: string, b: string): number {
  return COLLATOR.compare(a, b);
}

const byText = compareText;

/** Each column's order, smallest first. */
const ASCENDING: Record<SortKey, Compare> = {
  edited: (a, b) => byText(a.lastEdit, b.lastEdit),
  name: (a, b) => byText(a.name, b.name),
  ref: (a, b) => byText(a.ref, b.ref),
  gaps: (a, b) => a.gapCount - b.gapCount,
};

/** A route with nothing in the column (no ref, no name) goes last, either way round. */
const isBlank = (route: OsmRouteSummary, key: SortKey) =>
  (key === 'ref' && route.ref === '') || (key === 'name' && route.name === '');

/**
 * The routes in the table's order: the column's, then by name and relation id, so equal rows
 * keep one order from page to page.
 */
export function sortRoutes(
  routes: readonly OsmRouteSummary[],
  { key, direction }: OsmTableSort,
): OsmRouteSummary[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...routes].sort(
    (a, b) =>
      Number(isBlank(a, key)) - Number(isBlank(b, key)) ||
      sign * ASCENDING[key](a, b) ||
      byText(a.name, b.name) ||
      a.id - b.id,
  );
}

/** A column header's click: its own sort flips; another column starts at its natural way. */
export function nextSort(current: OsmTableSort, key: SortKey): OsmTableSort {
  if (current.key === key) {
    return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }
  // Newest edit and most gaps first; names and refs A to Z.
  return { key, direction: key === 'edited' || key === 'gaps' ? 'desc' : 'asc' };
}
