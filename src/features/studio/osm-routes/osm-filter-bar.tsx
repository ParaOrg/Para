import { Button } from '@/design-system/primitives/button';

import { OsmFacetChip } from './osm-facet-chip';
import type { FacetCounts, InParaCounts } from './osm-facet-counts';
import { OsmFacetEditor } from './osm-facet-editor';
import {
  FACETS,
  FACET_LABELS,
  IN_PARA_LABELS,
  NEEDS_WORK_LABELS,
  NO_NETWORK,
  chosenLabel,
  editedLabel,
  type Facet,
} from './osm-filter-labels';
import { OsmFilterMenu } from './osm-filter-menu';
import { OsmSearchField } from './osm-search-field';
import { DEFAULT_QUERY, hasFilters, withoutFilters, type OsmTableQuery } from './osm-table-query';

interface OsmFilterBarProps {
  query: OsmTableQuery;
  /** The facets' counts; null while the index loads. */
  counts: FacetCounts | null;
  /** The In Para facet's counts, or why there are none yet. */
  inParaCounts: InParaCounts;
  today: string;
  onChange: (next: OsmTableQuery) => void;
  /** Typing in the search: one step in the history for all of it, not one a letter. */
  onSearch: (search: string) => void;
}

/** A facet's chip words, or null when it is not in use. */
function valueOf(facet: Facet, query: OsmTableQuery): string | null {
  if (facet === 'edited') return query.edited.kind === 'any' ? null : editedLabel(query.edited);
  if (facet === 'needsWork') {
    return query.needsWork.length === 0
      ? null
      : chosenLabel(query.needsWork.map((reason) => NEEDS_WORK_LABELS[reason]));
  }
  if (facet === 'inPara') {
    return query.inPara.length === 0
      ? null
      : chosenLabel(query.inPara.map((answer) => IN_PARA_LABELS[answer]));
  }
  return query.networks.length === 0
    ? null
    : chosenLabel(query.networks.map((network) => network || NO_NETWORK));
}

/** The facet taken off: its default back, on the first page. */
function withoutFacet(facet: Facet, query: OsmTableQuery): OsmTableQuery {
  const cleared = { ...query, page: 1 };
  if (facet === 'edited') return { ...cleared, edited: DEFAULT_QUERY.edited };
  if (facet === 'needsWork') return { ...cleared, needsWork: [] };
  if (facet === 'inPara') return { ...cleared, inPara: [] };
  return { ...cleared, networks: [] };
}

/** The search, Filter, a chip per facet, and Clear filters while any is in use (4997:2760). */
export function OsmFilterBar({
  query,
  counts,
  inParaCounts,
  today,
  onChange,
  onSearch,
}: OsmFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <OsmSearchField value={query.search} onChange={onSearch} />
      <OsmFilterMenu
        query={query}
        counts={counts}
        inParaCounts={inParaCounts}
        today={today}
        onChange={onChange}
      />
      {/* The facets in use first, as Linear lists them; each once. */}
      {[...FACETS]
        .sort((a, b) => Number(valueOf(b, query) !== null) - Number(valueOf(a, query) !== null))
        .map((facet) => (
          <OsmFacetChip
            key={facet}
            facet={FACET_LABELS[facet]}
            value={valueOf(facet, query)}
            onRemove={() => onChange(withoutFacet(facet, query))}
          >
            {(close) => (
              <OsmFacetEditor
                facet={facet}
                query={query}
                counts={counts}
                inParaCounts={inParaCounts}
                today={today}
                onChange={onChange}
                onApplied={close}
              />
            )}
          </OsmFacetChip>
        ))}
      {hasFilters(query) && (
        <Button
          variant="plain"
          size="small"
          label="Clear filters"
          onClick={() => onChange(withoutFilters(query))}
        />
      )}
    </div>
  );
}
