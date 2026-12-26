import { ChevronDownIcon } from '@/shared/ui/route-icons';

interface DrawSummaryProps {
  /** "4 points", and how much of them is straight. */
  title: string;
  /** Where the line runs: "Aurora Boulevard to Tulay ng Kalayaan". */
  detail: string | null;
  onOpen: () => void;
}

/** The line in two rows, for a phone's low sheet (the studio's Figma, D2), and the way to its points. */
export function DrawSummary({ title, detail, onOpen }: DrawSummaryProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-base font-bold">{title}</p>
        {detail && <p className="truncate text-sm/5 text-para-text-secondary">{detail}</p>}
      </div>
      <button
        type="button"
        aria-label="Show the points"
        onClick={onOpen}
        className="grid size-11 shrink-0 place-items-center rounded-lg text-para-icon-primary hover:bg-para-surface-hover"
      >
        <span aria-hidden className="size-5 rotate-180 *:size-full">
          <ChevronDownIcon />
        </span>
      </button>
    </div>
  );
}
