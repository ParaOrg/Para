import type { ReactNode } from 'react';

import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';

interface LibraryTitleProps {
  id: string;
  title: string;
  onBack: () => void;
  /** At the title's right: + Add, or a signboard's ⋮. */
  action?: ReactNode;
}

/** The top of each library screen: back, what it is, and its one action. */
export function LibraryTitle({ id, title, onBack, action }: LibraryTitleProps) {
  return (
    <div className="flex min-h-8 w-full items-center gap-3">
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="relative size-5 shrink-0 text-text-primary *:size-full before:absolute before:-inset-2.5"
      >
        <ArrowLeftIcon />
      </button>
      <h2 id={id} className="min-w-0 flex-1 truncate text-xl/7 font-bold text-text-primary">
        {title}
      </h2>
      {action}
    </div>
  );
}
