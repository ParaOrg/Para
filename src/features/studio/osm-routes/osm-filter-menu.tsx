import { useId, useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { FilterIcon } from '@/shared/ui/map-control-icons';
import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { FacetCounts, InParaCounts } from './osm-facet-counts';
import { OsmFacetEditor } from './osm-facet-editor';
import { FACETS, FACET_LABELS, editedLabel, type Facet } from './osm-filter-labels';
import { FILTER_PANEL, POPOVER_PANEL } from './osm-page-look';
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

/** What a facet's row says is chosen: "Last 90 days", "2", or nothing. */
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
 * Filter and its card (Figma 71:815): the facets one under another, each opening onto its values,
 * one at a time. No Mode: the count tabs choose it.
 */
export function OsmFilterMenu({
  query,
  counts,
  inParaCounts,
  today,
  onChange,
}: OsmFilterMenuProps) {
  const { isOpen, anchorRef, toggle, close } = usePopover();
  const [openFacet, setOpenFacet] = useState<Facet | null>(null);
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
        <div
          role="group"
          aria-label="Filter by"
          tabIndex={-1}
          className={cn(POPOVER_PANEL, FILTER_PANEL, 'flex flex-col gap-3')}
        >
          <p aria-hidden className="text-base/6 font-bold text-para-text-primary">
            Filter by
          </p>
          {FACETS.map((facet, index) => (
            <FacetSection
              key={facet}
              label={FACET_LABELS[facet]}
              hint={hintOf(facet, query)}
              isOpen={facet === openFacet}
              isFirst={index === 0}
              onToggle={() => setOpenFacet(facet === openFacet ? null : facet)}
            >
              <OsmFacetEditor
                facet={facet}
                query={query}
                counts={counts}
                inParaCounts={inParaCounts}
                today={today}
                onChange={onChange}
                onApplied={close}
              />
            </FacetSection>
          ))}
          <p className="text-sm/5 text-para-text-secondary">Counts follow the other filters.</p>
        </div>
      )}
    </div>
  );
}

interface FacetSectionProps {
  label: string;
  hint: string;
  isOpen: boolean;
  isFirst: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** One facet's row, what is chosen at its right, and its editor under it while it is open. */
function FacetSection({ label, hint, isOpen, isFirst, onToggle, children }: FacetSectionProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        data-autofocus={isFirst ? true : undefined}
        onClick={onToggle}
        className="flex items-center gap-2 rounded-sm text-left text-sm/5 font-semibold text-para-text-primary"
      >
        <span className="flex-1">{label}</span>{' '}
        <span className="min-w-0 truncate font-medium text-para-text-action">{hint}</span>
        <span
          aria-hidden
          className={cn('size-4 text-para-icon-primary *:size-full', isOpen && 'rotate-180')}
        >
          <ChevronDownIcon />
        </span>
      </button>
      {isOpen && <div id={id}>{children}</div>}
    </div>
  );
}
