import type { ReactNode } from 'react';

import { TerminalIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { SEARCH_CHIPS, type ChipKind } from './search-chips';
import { SchoolIcon, ShopIcon, StationIcon } from './search-icons';

/** Each chip's icon (frame 2): the T disc, the station placeholder, Maki's shop and school. */
const CHIP_ICON = {
  terminals: <TerminalIcon />,
  stations: <StationIcon />,
  malls: <ShopIcon />,
  schools: <SchoolIcon />,
} satisfies Record<ChipKind, ReactNode>;

interface CategoryChipsProps {
  /** The chip picked, whose places are listed under the row; null for none. */
  picked: ChipKind | null;
  onToggle: (kind: ChipKind) => void;
}

/**
 * The category chips before anything is typed (Figma CategoryChip, 5385:2733): one row that
 * scrolls sideways. Each a toggle button; a press keeps the caret in the field, so typing goes
 * on where it was and a phone's keyboard stays up.
 */
export function CategoryChips({ picked, onToggle }: CategoryChipsProps) {
  return (
    <div
      role="group"
      aria-label="Places near"
      className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-2"
    >
      {SEARCH_CHIPS.map(({ kind, label }) => {
        const isPicked = kind === picked;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={isPicked}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onToggle(kind)}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm/5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset',
              isPicked
                ? 'bg-bg-fill-inverse text-text-on-fill'
                : 'bg-bg-fill-secondary text-text-primary',
            )}
          >
            <span aria-hidden className="block size-5 shrink-0 *:size-full">
              {CHIP_ICON[kind]}
            </span>
            {label}
          </button>
        );
      })}
    </div>
  );
}
