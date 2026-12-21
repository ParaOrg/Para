import { useId, type ReactNode } from 'react';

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
  /** False before the map is made and with no fix: nowhere to list near yet. */
  canListNear: boolean;
  onToggle: (kind: ChipKind) => void;
}

/**
 * The category chips before anything is typed (Figma CategoryChip, 5385:2733): one row that
 * scrolls sideways. Each a toggle button; a press keeps the caret in the field, so typing goes
 * on where it was and a phone's keyboard stays up. Before the map is made, each says why it does
 * nothing yet (aria-disabled, so a screen reader still finds it and hears the reason).
 */
export function CategoryChips({ picked, canListNear, onToggle }: CategoryChipsProps) {
  const reasonId = useId();
  return (
    <div
      role="group"
      aria-label="Places near"
      className="flex scrollbar-none gap-2 overflow-x-auto px-4 pb-2"
    >
      {!canListNear && (
        <p id={reasonId} className="sr-only">
          The map is still loading.
        </p>
      )}
      {SEARCH_CHIPS.map(({ kind, label }) => {
        const isPicked = kind === picked;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={isPicked}
            aria-disabled={!canListNear}
            aria-describedby={canListNear ? undefined : reasonId}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (canListNear) onToggle(kind);
            }}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm/5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset aria-disabled:text-content-disabled',
              // The ring in the fill's own foreground, so it shows on the dark picked fill too.
              isPicked
                ? 'bg-bg-fill-inverse text-text-on-fill focus-visible:ring-text-on-fill'
                : 'bg-bg-fill-secondary text-text-primary focus-visible:ring-brand-surface',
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
