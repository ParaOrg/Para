import { useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { FilterIcon } from '@/shared/ui/map-control-icons';
import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { OsmFacetEditor } from './osm-facet-editor';
import { FACETS, FACET_LABELS, editedLabel, type Facet } from './osm-filter-labels';
import { MENU_ROW, POPOVER_PANEL } from './osm-page-look';
import type { FacetCounts } from './osm-table-filter';
import type { OsmTableQuery } from './osm-table-query';
import { usePopover } from './use-popover';

interface OsmFilterMenuProps {
  query: OsmTableQuery;
  counts: FacetCounts;
  today: string;
  onChange: (next: OsmTableQuery) => void;
}

/** What a facet row says is chosen: "90 days", "2", or nothing. */
function hintOf(facet: Facet, query: OsmTableQuery): string {
  if (facet === 'edited') return query.edited.kind === 'any' ? '' : editedLabel(query.edited);
  const count = facet === 'needsWork' ? query.needsWork.length : query.networks.length;
  return count > 0 ? String(count) : '';
}

/**
 * Filter and its menu (4999:3476, Linear's): the facets on the left, the chosen one's values on
 * the right. No Mode (the count tabs choose it, answer 1), no Edited by until its data exists
 * (answer 3), no In Para until its table does (phase 6).
 */
export function OsmFilterMenu({ query, counts, today, onChange }: OsmFilterMenuProps) {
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
        <div className={cn(POPOVER_PANEL, 'flex')}>
          <div
            role="group"
            aria-label="Filter by"
            className="flex w-50 flex-col gap-0.5 border-r border-neutral-150 p-2"
          >
            {FACETS.map((each, index) => (
              <button
                key={each}
                type="button"
                aria-pressed={each === facet}
                data-autofocus={index === 0 ? true : undefined}
                onClick={() => setFacet(each)}
                className={cn(MENU_ROW, each === facet && 'bg-surface-tertiary')}
              >
                <span className="flex-1">{FACET_LABELS[each]}</span>
                <span className="max-w-24 truncate text-xs/4 text-neutral-400">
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
            today={today}
            onChange={onChange}
            onApplied={close}
          />
        </div>
      )}
    </div>
  );
}
