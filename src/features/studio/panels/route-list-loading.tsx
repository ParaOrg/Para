const ROWS = ['first', 'second', 'third'];

/** The route list while the routes are still being read (Figma 50:1082): three rows to come. */
export function RouteListLoading() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">Reading the saved routes…</span>
      {ROWS.map((row) => (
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
