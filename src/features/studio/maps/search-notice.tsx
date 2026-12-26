import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { DoneSign } from '../common/map-signs';

/** What a notice says went: amber where the search goes on without it, red where a change did not go. */
type NoticeTone = 'warning' | 'danger' | 'done';

const SIGN = {
  warning: { icon: <AlertCircleIcon />, colour: 'text-para-icon-warning' },
  danger: { icon: <AlertCircleIcon />, colour: 'text-para-icon-danger' },
  done: { icon: <DoneSign />, colour: 'text-para-icon-success' },
} satisfies Record<NoticeTone, { icon: ReactNode; colour: string }>;

interface SearchNoticeProps {
  tone?: NoticeTone;
  text: string;
  /** How it is said where nothing else says it: an alert, for a problem found after a press. */
  role?: 'alert';
  onRetry?: () => void;
}

/** A notice of the studio's search, inset where it applies (Figma 65:761), with its Try again. */
export function SearchNotice({ tone = 'warning', text, role, onRetry }: SearchNoticeProps) {
  const { icon, colour } = SIGN[tone];
  return (
    <div className="flex gap-2 rounded-xl bg-para-surface-sunken px-3 py-2.5 text-sm/5 text-para-text-primary">
      <span aria-hidden className={cn('mt-px block size-4.5 shrink-0 *:size-full', colour)}>
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p role={role}>{text}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-sm font-semibold text-para-text-action outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
