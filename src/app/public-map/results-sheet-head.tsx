import { ResultsBackRow } from '@/features/routes/search/results-back-row';

interface ResultsSheetHeadProps {
  /** The picked route's name. */
  title: string;
  /** Back to the results, and whether it was asked from the keyboard. */
  onBack: (isFromKeyboard: boolean) => void;
}

/**
 * The top of the cards of a route picked in search (Figma frame 7, 5385:2707): the grabber, then
 * "‹ Results" and the route's name, joined to the cards under it as the first card's own head is
 * (SearchSheetHead). Docked under the wide map's field, the row alone.
 */
export function ResultsSheetHead({ title, onBack }: ResultsSheetHeadProps) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-t-2xl bg-bg-surface py-2 shadow-bottom-sheet-top-shadow @float:rounded-none @float:shadow-none">
      {/* SheetGrabber (5385:2714): drawn only; the sheet's own handle is the keyboard's. */}
      <span
        aria-hidden
        className="h-1.25 w-9 shrink-0 rounded-full bg-stroke-secondary @float:hidden"
      />
      <ResultsBackRow title={title} onBack={onBack} />
    </div>
  );
}
