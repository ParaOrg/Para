/** How many rows stand in while OpenStreetMap's files are on their way (Figma frame 4b). */
const ROWS = ['first', 'second', 'third'];

/**
 * The rows still to come from OpenStreetMap's files (Figma SkeletonRow, 5385:2737, in frame 4b):
 * three grey ones under one heading. Drawn only once a file has taken 300 ms, so a fast answer
 * never flashes them: by a transition from their first frame (`starting:`), which renders nothing
 * again. Hidden from a screen reader, which hears the list is busy.
 */
export function SkeletonRows() {
  return (
    <div
      aria-hidden
      data-testid="search-skeleton"
      className="transition-opacity delay-300 duration-quick starting:opacity-0"
    >
      <p className="px-4 pt-3 pb-1 text-xs/4 font-semibold text-text-secondary">
        Places, areas and streets
      </p>
      {ROWS.map((row) => (
        <div key={row} className="flex h-14.5 items-center gap-3 px-4">
          <span className="size-6 shrink-0 rounded-full bg-bg-fill-secondary" />
          <span className="flex min-w-0 flex-col gap-2">
            <span className="h-2.5 w-40 rounded-full bg-bg-fill-secondary" />
            <span className="h-2.5 w-55 rounded-full bg-bg-fill-secondary" />
          </span>
        </div>
      ))}
    </div>
  );
}
