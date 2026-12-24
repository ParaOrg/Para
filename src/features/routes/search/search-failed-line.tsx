import type { MouseEvent } from 'react';

interface SearchFailedLineProps {
  /** Asks for every file that failed again. */
  onRetry: () => void;
  /** Puts the focus back in the field, or on the place card: where it goes as the button leaves. */
  onFocusField: () => void;
}

/**
 * In the skeletons' place when one of OpenStreetMap's files did not load (Figma's note to frame
 * 4b), under whatever the others found. Looks as the line a chip's places have (SearchSourceNotes).
 * On a street's or an area's place card too, whose hintuans need the landmark file or the outline.
 */
export function SearchFailedLine({ onRetry, onFocusField }: SearchFailedLineProps) {
  const handleRetry = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.currentTarget === document.activeElement) onFocusField();
    onRetry();
  };
  return (
    <p className="flex items-baseline gap-2 px-4 py-2 text-sm/5 text-text-secondary">
      Places couldn’t load. Check your connection.
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleRetry}
        className="shrink-0 rounded-sm font-semibold text-text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
      >
        Try again
      </button>
    </p>
  );
}
