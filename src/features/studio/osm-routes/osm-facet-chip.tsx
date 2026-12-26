import type { ReactNode } from 'react';

import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { POPOVER_PANEL } from './osm-page-look';
import { PlusIcon } from './osm-table-icons';
import { usePopover } from './use-popover';

interface OsmFacetChipProps {
  /** The facet's name: "Network". */
  facet: string;
  /** What is chosen, as the chip says it ("Last 90 days"); null while the facet is not in use. */
  value: string | null;
  onRemove: () => void;
  /** The facet's editor, in the chip's popover; given `close` for an editor that applies. */
  children: (close: () => void) => ReactNode;
}

/**
 * A facet's chip (Figma's FilterChip, 4995:2729, Linear's): dashed "+ Network" while it is not in
 * use, "Network: LTFRB" with ✕ once it is. Either opens the facet's editor under it; ✕ takes the
 * facet off.
 */
export function OsmFacetChip({ facet, value, onRemove, children }: OsmFacetChipProps) {
  const { isOpen, anchorRef, toggle, close } = usePopover();
  const isApplied = value !== null;
  return (
    <div ref={anchorRef} className="relative">
      <div
        className={cn(
          'flex h-7 items-center gap-1 rounded-lg border text-sm/5 font-medium',
          isApplied
            ? 'border-transparent bg-para-surface-selected pr-1.5 pl-2 text-para-text-action'
            : 'border-para-border-default bg-para-surface-default px-2 text-para-text-primary hover:bg-para-surface-hover',
        )}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={toggle}
          className="flex items-center gap-1 rounded-md focus-visible:outline-2 focus-visible:outline-para-border-focus"
        >
          {!isApplied && (
            <span aria-hidden className="size-3.5 text-text-primary *:size-full">
              <PlusIcon />
            </span>
          )}
          {isApplied ? `${facet}: ${value}` : facet}
        </button>
        {isApplied && (
          <button
            type="button"
            aria-label={`Remove the ${facet} filter`}
            title={`Remove the ${facet} filter`}
            onClick={onRemove}
            className="size-3.5 rounded-full text-text-primary *:size-full focus-visible:outline-2 focus-visible:outline-para-border-focus"
          >
            <CloseIcon />
          </button>
        )}
      </div>
      {isOpen && (
        <div tabIndex={-1} className={POPOVER_PANEL}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
