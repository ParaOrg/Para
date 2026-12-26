import type { MouseEventHandler } from 'react';

import { CrossIcon } from '@/features/routes/search/cross-icon';
import { cn } from '@/shared/utils/cn';

interface CrossButtonProps {
  /** What it takes away: its name, and its tooltip. */
  label: string;
  onClick: () => void;
  /** 44 across under a finger, as a card's own; else 32 everywhere, as in a list's row. */
  isLargeOnTouch?: boolean;
  onMouseDown?: MouseEventHandler<HTMLButtonElement>;
}

/** The ✕ of the studio search's rows and of the picked place's card (Figma 65:6, 65:1514). */
export function CrossButton({
  label,
  onClick,
  isLargeOnTouch = false,
  onMouseDown,
}: CrossButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={onMouseDown}
      onClick={onClick}
      className={cn(
        'grid shrink-0 place-items-center rounded-lg text-para-icon-secondary outline-none hover:bg-para-surface-hover focus-visible:ring-2 focus-visible:ring-para-border-focus active:bg-para-surface-pressed',
        isLargeOnTouch ? 'size-11 sm:size-8' : 'size-8',
      )}
    >
      <span className="block size-5 *:size-full">
        <CrossIcon />
      </span>
    </button>
  );
}
