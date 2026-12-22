import type { MouseEvent } from 'react';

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
        <NavigationOffIcon />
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

/**
 * Figma’s `navigation-off` (3872:5982), 20 px. Its own copy of the locator’s: one file for both would
 * be loaded as the map opens, and this comes with the search.
 */
function NavigationOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5 shrink-0">
      <path d="M18 11.9004C18 8.53145 15.2693 5.80078 11.9004 5.80078C8.53146 5.80078 5.80079 8.53145 5.80079 11.9004C5.80079 15.2693 8.53146 18 11.9004 18C15.2693 18 18 15.2693 18 11.9004ZM19.8008 11.9004C19.8008 16.2634 16.2635 19.8008 11.9004 19.8008C7.53735 19.8008 4.00001 16.2634 4.00001 11.9004C4.00001 7.53734 7.53735 4 11.9004 4C16.2635 4 19.8008 7.53734 19.8008 11.9004Z" />
      <path d="M14 11.9004C14 10.7406 13.0602 9.80078 11.9004 9.80078C10.7406 9.80078 9.80079 10.7406 9.80079 11.9004C9.80079 13.0602 10.7406 14 11.9004 14C13.0602 14 14 13.0602 14 11.9004ZM15.8008 11.9004C15.8008 14.0543 14.0543 15.8008 11.9004 15.8008C9.74649 15.8008 8.00001 14.0543 8.00001 11.9004C8.00001 9.74648 9.74649 8 11.9004 8C14.0543 8 15.8008 9.74648 15.8008 11.9004Z" />
      <path d="M21.9004 11C22.3975 11 22.8008 11.4033 22.8008 11.9004C22.8008 12.3974 22.3975 12.8008 21.9004 12.8008H18.9004C18.4033 12.8008 18 12.3974 18 11.9004C18 11.4033 18.4033 11 18.9004 11H21.9004Z" />
      <path d="M4.90039 11C5.39745 11 5.80079 11.4033 5.80079 11.9004C5.80079 12.3974 5.39745 12.8008 4.90039 12.8008H1.90039C1.40333 12.8008 1 12.3974 1 11.9004C1 11.4033 1.40333 11 1.90039 11H4.90039Z" />
      <path d="M11 21.9004V18.9004C11 18.4033 11.4033 18 11.9004 18C12.3975 18 12.8008 18.4033 12.8008 18.9004V21.9004C12.8008 22.3974 12.3975 22.8008 11.9004 22.8008C11.4033 22.8008 11 22.3974 11 21.9004Z" />
      <path d="M11.0039 4.90039V1.90039C11.0039 1.40333 11.4072 1 11.9043 1C12.4014 1 12.8047 1.40333 12.8047 1.90039V4.90039C12.8047 5.39745 12.4014 5.80078 11.9043 5.80078C11.4072 5.80078 11.0039 5.39745 11.0039 4.90039Z" />
    </svg>
  );
}
