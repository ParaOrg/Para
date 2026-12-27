interface RowsLoadingProps {
  /** What is being read, for a screen reader: "Reading the saved routes…". */
  words: string;
  /** How many rows to draw. */
  rows: number;
}

/** A panel's list while it is still being read (Figma 50:1082, 69:1247): the rows to come. */
export function RowsLoading({ words, rows }: RowsLoadingProps) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{words}</span>
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          aria-hidden
          className="flex items-center gap-3 px-2 py-1.5 *:bg-para-surface-sunken motion-safe:animate-pulse"
        >
          <span className="size-10 shrink-0 rounded-xl" />
          <span className="flex flex-1 flex-col gap-2 bg-transparent! *:rounded-full *:bg-para-surface-sunken">
            <span className="h-3 w-3/5" />
            <span className="h-2.5 w-2/5" />
          </span>
        </div>
      ))}
    </div>
  );
}
