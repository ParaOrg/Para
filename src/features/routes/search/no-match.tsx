import { useRef } from 'react';

import { CategoryChips } from './category-chips';
import type { ChipKind } from './search-chips';

interface NoMatchProps {
  /** What was looked for, trimmed. */
  typed: string;
  /** Whether a chip has somewhere to list near yet (CategoryChips). */
  canListNear: boolean;
  /** A chip tapped: its places take this one's place, the text let go. */
  onChip: (kind: ChipKind) => void;
  /** Puts the caret back in the field: where focus goes as the chip it was on leaves. */
  onFocusField: () => void;
}

/**
 * Nothing matched in any group (Figma frame 4a, 5389:3096): what was typed, what to try, and the
 * chips, to browse instead.
 */
export function NoMatch({ typed, canListNear, onChip, onFocusField }: NoMatchProps) {
  const root = useRef<HTMLDivElement>(null);
  const handleChip = (kind: ChipKind) => {
    if (root.current?.contains(document.activeElement)) onFocusField();
    onChip(kind);
  };
  return (
    <div ref={root}>
      <div className="flex flex-col gap-1.5 p-4">
        <p className="text-base-lower font-semibold wrap-anywhere text-text-primary">
          No place called “{typed}” yet
        </p>
        <p className="text-sm/5 text-text-secondary">
          Check the spelling, or try a nearby landmark, a hintuan, or a route’s signboard like
          “Cubao – Divisoria”.
        </p>
      </div>
      <CategoryChips picked={null} canListNear={canListNear} onToggle={handleChip} />
    </div>
  );
}
