import { Button } from '@/design-system/primitives/button';
import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { MENU_ROW, MENU_ROW_CHOSEN, POPOVER_PANEL } from './osm-page-look';
import { CheckIcon } from './osm-table-icons';
import { SORT_KEYS, type OsmTableSort, type SortKey } from './osm-table-query';
import { usePopover } from './use-popover';

/** The sortable columns as the menu and the headers name them. */
export const SORT_LABELS: Record<SortKey, string> = {
  edited: 'Last edited',
  name: 'Name',
  ref: 'Ref',
  gaps: 'Gaps',
};

interface OsmSortMenuProps {
  sort: OsmTableSort;
  /** A column chosen; the caller picks its direction (nextSort). */
  onSortBy: (key: SortKey) => void;
}

/** "Sort: Last edited" and its menu of the sortable columns; the headers sort too. */
export function OsmSortMenu({ sort, onSortBy }: OsmSortMenuProps) {
  const { isOpen, anchorRef, toggle, close } = usePopover();
  return (
    <div ref={anchorRef} className="relative">
      <Button
        variant="secondary"
        size="small"
        label={`Sort: ${SORT_LABELS[sort.key]}`}
        lastIcon={<ChevronDownIcon />}
        aria-expanded={isOpen}
        onClick={toggle}
      />
      {isOpen && (
        <div
          role="group"
          aria-label="Sort by"
          tabIndex={-1}
          className={cn(POPOVER_PANEL, 'right-0 left-auto flex w-44 flex-col gap-0.5 p-2')}
        >
          {SORT_KEYS.map((key, index) => {
            const isChosen = key === sort.key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={isChosen}
                data-autofocus={index === 0 ? true : undefined}
                className={cn(MENU_ROW, isChosen && MENU_ROW_CHOSEN)}
                onClick={() => {
                  if (!isChosen) onSortBy(key);
                  close();
                }}
              >
                <span className="flex-1">{SORT_LABELS[key]}</span>
                {isChosen && (
                  <span aria-hidden className="size-4 *:size-full">
                    <CheckIcon />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
