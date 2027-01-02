import { ResultsBackRow } from '@/features/routes/search/results-back-row';
import { SheetGrabber } from '@/shared/ui/sheet-grabber';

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
    <div className="flex flex-col rounded-t-2xl bg-bg-surface pb-2 shadow-bottom-sheet-top-shadow in-data-near-top:shadow-none @float:rounded-none @float:pt-2 @float:shadow-none">
      <SheetGrabber className="pb-2.5" />
      <ResultsBackRow title={title} onBack={onBack} />
    </div>
  );
}
