import { SearchKeycap } from './search-keycap';

/**
 * The keys at the foot of the search's list (the proposal's KeyHints, 5114:2861): ↑ ↓ move, ↵ go,
 * Esc close. Hidden from a screen reader, which hears the combobox's own keys.
 */
export function SearchKeyHints() {
  return (
    <p
      aria-hidden
      className="flex items-center gap-4 border-t border-stroke-default px-4 pt-2 pb-2.5 text-xs/4 text-text-secondary"
    >
      <span className="flex items-center gap-1">
        <SearchKeycap label="↑" />
        <SearchKeycap label="↓" />
        move
      </span>
      <span className="flex items-center gap-1">
        <SearchKeycap label="↵" />
        go
      </span>
      <span className="flex items-center gap-1">
        <SearchKeycap label="Esc" />
        close
      </span>
    </p>
  );
}
