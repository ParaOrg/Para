import type { ReactNode } from 'react';

import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { FILTER_PANEL, POPOVER_PANEL } from './osm-page-look';
import { usePopover } from './use-popover';

interface OsmFacetChipProps {
  /** The facet's name: "Network". */
  facet: string;
  /** What the chip says: "Network: LTFRB", "Last 90 days". */
  words: string;
  onRemove: () => void;
  /** The facet's editor, in the chip's popover; given `close` for an editor that applies. */
  children: (close: () => void) => ReactNode;
}

/** A filter in use (Figma 71:815): its words open its editor under it, and ✕ takes it off. */
export function OsmFacetChip({ facet, words, onRemove, children }: OsmFacetChipProps) {
  const { isOpen, anchorRef, toggle, close } = usePopover();
  return (
    <div ref={anchorRef} className="relative max-w-full">
      <div className="flex items-center gap-1 rounded-lg bg-para-surface-selected px-2.5 py-1.25 text-sm/5 font-medium text-para-text-action hover:bg-para-surface-selected-hover">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={toggle}
          className="min-w-0 truncate rounded-sm"
        >
          {words}
        </button>
        <button
          type="button"
          aria-label={`Remove the ${facet} filter`}
          title={`Remove the ${facet} filter`}
          onClick={onRemove}
          className="size-3.5 shrink-0 rounded-sm *:size-full"
        >
          <CloseIcon />
        </button>
      </div>
      {isOpen && (
        <div tabIndex={-1} className={cn(POPOVER_PANEL, FILTER_PANEL)}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
