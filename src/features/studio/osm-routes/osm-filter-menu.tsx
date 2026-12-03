import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { FilterIcon } from '@/shared/ui/map-control-icons';
import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { FacetCounts, InParaCounts } from './osm-facet-counts';
import { OsmFacetEditor } from './osm-facet-editor';
import { FACETS, FACET_LABELS, editedLabel, type Facet } from './osm-filter-labels';
import { MENU_ROW, POPOVER_PANEL } from './osm-page-look';
import type { OsmTableQuery } from './osm-table-query';
import { usePopover } from './use-popover';

interface OsmFilterMenuProps {
  query: OsmTableQuery;
  /** The facets' counts; null while the index loads. */
  counts: FacetCounts | null;
  /** The In Para facet's counts, or why there are none yet. */
  inParaCounts: InParaCounts;
  today: string;
  onChange: (next: OsmTableQuery) => void;
}

/** What a facet row says is chosen: "90 days", "2", or nothing. */
function hintOf(facet: Facet, query: OsmTableQuery): string {
  if (facet === 'edited') return query.edited.kind === 'any' ? '' : editedLabel(query.edited);
  const chosen: Record<Exclude<Facet, 'edited'>, readonly string[]> = {
    needsWork: query.needsWork,
    networks: query.networks,
    inPara: query.inPara,
  };
  const count = chosen[facet].length;
  return count > 0 ? String(count) : '';
}

/**
 * Filter and its menu (4999:3476, Linear's): the facets on the left, the chosen one's values on
 * the right. No Mode: the count tabs choose it. No Edited by: mapper names are asked one route at
 * a time.
 */
export function OsmFilterMenu({
  query,
  counts,
  inParaCounts,
  today,
  onChange,
}: OsmFilterMenuProps) {
  const { isOpen, anchorRef, toggle, close } = usePopover();
  const [facet, setFacet] = useState<Facet>('edited');
  return (
    <div ref={anchorRef} className="relative">
      <Button
        variant="secondary"
        size="small"
        label="Filter"
        firstIcon={<FilterIcon />}
        aria-expanded={isOpen}
        onClick={toggle}
      />
      {isOpen && (
        <div tabIndex={-1} className={cn(POPOVER_PANEL, 'flex')}>
          <div
            role="group"
            aria-label="Filter by"
            className="flex w-50 flex-col gap-0.5 border-r border-stroke-default p-2"
          >
            {FACETS.map((each, index) => (
              <button
                key={each}
                type="button"
                aria-pressed={each === facet}
                data-autofocus={index === 0 ? true : undefined}
                onClick={() => setFacet(each)}
                className={cn(MENU_ROW, each === facet && 'bg-bg-fill-secondary')}
              >
                <span className="flex-1">{FACET_LABELS[each]}</span>
                <span className="max-w-24 truncate text-xs/4 text-text-tertiary">
                  {hintOf(each, query)}
                </span>
                <span aria-hidden className="size-4 -rotate-90 *:size-full">
                  <ChevronDownIcon />
                </span>
              </button>
            ))}
          </div>
          <OsmFacetEditor
            key={facet}
            facet={facet}
            query={query}
            counts={counts}
            inParaCounts={inParaCounts}
            today={today}
            onChange={onChange}
            onApplied={close}
          />
        </div>
      )}
    </div>
  );
}
