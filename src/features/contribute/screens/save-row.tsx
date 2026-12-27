import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { ChevronRightIcon } from '../stop-notes/stop-note-icons';

interface SaveRowProps {
  /** A 24 px icon in its own colour. */
  icon: ReactNode;
  title: ReactNode;
  /** A line under the title, for the names. */
  hint?: string;
  /** In the hint's place: what is wrong with what was said, and what to do. */
  problem?: string;
  /** What was said, at the right; nothing said yet, "Add". */
  value?: string;
  /** Opens its sheet, or its page. Without it the row only says what it says. */
  onOpen?: () => void;
}

/** One line of the Save form's list (3a, 5449:7739): what it is about, and what was said of it. */
export function SaveRow({ icon, title, hint, problem, value, onOpen }: SaveRowProps) {
  const content = (
    <>
      <span aria-hidden className="size-6 shrink-0 *:size-full">
        {icon}
      </span>
      {hint || problem ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('line-clamp-2 text-base/6 break-words', !problem && 'font-bold')}>
            {title}
          </span>
          <span
            className={cn('text-sm/5', problem ? 'text-content-error' : 'text-content-tertiary')}
          >
            {problem ?? hint}
          </span>
        </span>
      ) : (
        <>
          <span className="shrink-0 text-base/6">{title}</span>
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-right text-base/6',
              value ? 'font-semibold' : 'font-medium text-parabrand-800',
            )}
          >
            {value ?? 'Add'}
          </span>
        </>
      )}
    </>
  );
  const line = 'flex min-h-12 w-full items-center gap-3 py-3 pr-3.5 pl-4 text-left';
  return (
    <li>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cn(
            line,
            'outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset active:bg-surface-secondary',
          )}
        >
          {content}
          <span aria-hidden className="size-5 shrink-0 text-content-tertiary *:size-full">
            <ChevronRightIcon />
          </span>
        </button>
      ) : (
        <div className={line}>{content}</div>
      )}
    </li>
  );
}
