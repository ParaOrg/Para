import type { MouseEvent } from 'react';

interface ResultsBackRowProps {
  /** What is on show, on the row's right: a route's name, or the group viewed alone. */
  title: string;
  /** Back to the results, and whether the button was pressed from the keyboard. */
  onBack: (isFromKeyboard: boolean) => void;
}

/**
 * "‹ Results" with what it leaves on its right (Figma frame 7, 5385:2707): over a route's cards,
 * and over a group "View all" opened alone.
 */
export function ResultsBackRow({ title, onBack }: ResultsBackRowProps) {
  // From the keyboard, a click has no pointer: `detail` is 0.
  const handleBack = (event: MouseEvent<HTMLButtonElement>) => onBack(event.detail === 0);
  return (
    <div className="flex w-full items-center justify-between gap-3 px-4">
      <button
        type="button"
        // A pointer leaves the field its focus, where it has it.
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleBack}
        className="shrink-0 rounded-sm text-base-lower text-brand-surface outline-none focus-visible:ring-2 focus-visible:ring-brand-surface"
      >
        <span aria-hidden>‹ </span>
        <span className="sr-only">Back to </span>Results
      </button>
      <span className="truncate text-sm/5 font-semibold text-text-secondary">{title}</span>
    </div>
  );
}
