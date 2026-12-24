const ROWS = ['a', 'b', 'c', 'd', 'e'] as const;
const BAR = 'rounded-full bg-bg-surface-secondary';

/** The list while it is read (5460:9859): grey rows where the recordings will be. */
export function ListLoading() {
  return (
    <div>
      <p role="status" className="px-4 pt-2.5 pb-1.5 text-xs/4 text-text-tertiary">
        Reading recordings…
      </p>
      <ul aria-hidden className="motion-safe:animate-pulse">
        {ROWS.map((row) => (
          <li key={row} className="flex gap-3 border-b border-border-primary px-4 py-4">
            <span className="size-6 shrink-0 rounded-md bg-bg-surface-secondary" />
            <span className="flex flex-1 flex-col gap-2">
              <span className={'h-3.5 w-3/5 ' + BAR} />
              <span className={'h-3 w-2/5 ' + BAR} />
              <span className={'h-2.5 w-1/2 ' + BAR} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
