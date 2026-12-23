import type { MouseEvent } from 'react';

import { NavigationOffIcon } from './navigation-off-icon';

interface LocationOffPillProps {
  /** Asks for location, as the locate button does. Called in the tap: a browser may need one. */
  onTurnOn: () => void;
  /** Puts the caret back in the field: where focus goes as the pill leaves with location on. */
  onFocusField: () => void;
}

/**
 * Under the field with location off (Figma LocationOffNotice, 5385:2742, in frame 5): the search
 * works the same, and one tap turns location on.
 */
export function LocationOffPill({ onTurnOn, onFocusField }: LocationOffPillProps) {
  const handleTurnOn = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.currentTarget === document.activeElement) onFocusField();
    onTurnOn();
  };
  return (
    <div className="flex px-4 pb-3">
      <div className="flex items-center gap-2 rounded-full bg-bg-surface px-3 py-2 text-sm/5 text-text-primary shadow-sm">
        <span aria-hidden className="size-5 shrink-0 *:size-full">
          <NavigationOffIcon />
        </span>
        <p>Location is off. Search still works.</p>
        <button
          type="button"
          // The field keeps focus, and a phone its keyboard.
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleTurnOn}
          className="shrink-0 rounded-sm font-semibold text-brand-surface outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          Turn on<span className="sr-only"> location</span>
        </button>
      </div>
    </div>
  );
}
