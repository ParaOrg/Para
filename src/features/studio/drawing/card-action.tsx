import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

interface CardActionProps {
  icon: ReactNode;
  label: string;
  /** Its key, at the right; none under a finger. */
  keyLabel: string;
  /** The keys as a screen reader is told them (aria-keyshortcuts). */
  shortcuts: string;
  isDestructive?: boolean;
  onClick: () => void;
}

/** An action on the selected points' card (the studio's Figma, D3): its icon, its words, and its key at the right. */
export function CardAction({
  icon,
  label,
  keyLabel,
  shortcuts,
  isDestructive = false,
  onClick,
}: CardActionProps) {
  return (
    <button
      type="button"
      aria-keyshortcuts={shortcuts}
      onClick={onClick}
      className={cn(
        'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-sm/5 font-medium hover:bg-para-surface-hover max-sm:h-11',
        isDestructive ? 'text-para-text-danger' : 'text-para-text-primary',
      )}
    >
      <span aria-hidden className="flex size-4.5 shrink-0 items-center justify-center *:size-full">
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <span
        aria-hidden
        className={cn('pointer-coarse:hidden', !isDestructive && 'text-para-text-secondary')}
      >
        {keyLabel}
      </span>
    </button>
  );
}
