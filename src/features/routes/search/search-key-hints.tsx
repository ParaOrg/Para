import { SearchKeycap } from './search-keycap';

interface SearchKeyHintsProps {
  /** Recent searches are listed: Del takes the one the arrows are on off the list. */
  canForget: boolean;
}

/**
 * The keys at the foot of the search's list (the proposal's KeyHints, 5114:2861): ↑ ↓ move, ↵ go,
 * Esc close, and Del remove under the recent searches. Hidden from a screen reader, which hears
 * the combobox's own keys and the recent searches' description.
 */
export function SearchKeyHints({ canForget }: SearchKeyHintsProps) {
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
      {canForget && (
        <span className="flex items-center gap-1">
          <SearchKeycap label="Del" />
          remove
        </span>
      )}
    </p>
  );
}
