import { cn } from '@/shared/utils/cn';

/** Each row's three bars, of uneven lengths as the words will be. */
const ROWS = [
  { id: 'a', bars: ['w-48', 'w-38', 'w-45'] },
  { id: 'b', bars: ['w-43', 'w-40', 'w-43'] },
  { id: 'c', bars: ['w-47', 'w-35', 'w-44'] },
  { id: 'd', bars: ['w-52', 'w-39', 'w-42'] },
  { id: 'e', bars: ['w-38', 'w-42', 'w-45'] },
] as const;
const BAR = 'rounded-full bg-bg-surface-secondary';

/** The list while it is read (5460:9859): grey rows where the recordings will be. */
export function ListLoading() {
  return (
    <div>
      <p role="status" className="px-4 pt-2.5 pb-1.5 text-xs/4 text-text-tertiary">
        Reading recordings…
      </p>
      <ul aria-hidden className="motion-safe:animate-pulse">
        {ROWS.map(({ id, bars: [name, facts, when] }) => (
          <li key={id} className="flex gap-3 border-b border-border-primary px-4 py-4">
            <span className="size-6 shrink-0 rounded-md bg-bg-surface-secondary" />
            <span className="flex flex-1 flex-col gap-2">
              <span className={cn('h-3.5', name, BAR)} />
              <span className={cn('h-3', facts, BAR)} />
              <span className={cn('h-2.5', when, BAR)} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
