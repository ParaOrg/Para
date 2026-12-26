const ROWS = ['a', 'b', 'c', 'd', 'e'] as const;
const BAR = 'h-3 rounded-full bg-para-surface-sunken';

/** The list while it is read (the studio's Figma, J1): grey rows where the recordings will be. */
export function ListLoading() {
  return (
    <div>
      <p role="status" className="sr-only">
        Reading recordings…
      </p>
      <ul aria-hidden className="flex flex-col gap-1 motion-safe:animate-pulse">
        {ROWS.map((row) => (
          <li key={row} className="flex items-center gap-3 px-2 py-3.5">
            <span className="size-10 shrink-0 rounded-xl bg-para-surface-sunken" />
            <span className="flex flex-1 flex-col gap-2">
              <span className={`w-3/4 ${BAR}`} />
              <span className={`w-1/2 ${BAR}`} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
