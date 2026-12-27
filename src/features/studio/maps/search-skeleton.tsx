const ROWS = ['first', 'second', 'third'];

/**
 * Nothing listed yet and something still on its way (Figma 65:761): three grey rows. Drawn only
 * once that has taken 300 ms, by a transition from their first frame, so a fast answer never
 * flashes them. Hidden from a screen reader, which hears the count once there is one.
 */
export function SearchSkeleton() {
  return (
    <div
      aria-hidden
      data-testid="studio-search-skeleton"
      className="flex flex-col gap-1 transition-opacity delay-300 duration-quick starting:opacity-0"
    >
      {ROWS.map((row) => (
        <div key={row} className="flex h-14 items-center gap-3 px-2">
          <span className="size-10 shrink-0 rounded-xl bg-para-surface-sunken" />
          <span className="flex min-w-0 flex-col gap-2">
            <span className="h-3 w-46 rounded-md bg-para-surface-sunken" />
            <span className="h-2.5 w-30 rounded-md bg-para-surface-sunken" />
          </span>
        </div>
      ))}
    </div>
  );
}
