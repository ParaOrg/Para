import type { ReactNode } from 'react';

import { SearchKeycap } from '@/features/routes/search/search-keycap';
import { cn } from '@/shared/utils/cn';

interface CardActionProps {
  icon: ReactNode;
  label: string;
  /** Its key, as a keycap at the right; none under a finger. */
  keycap: string;
  /** The keys as a screen reader is told them (aria-keyshortcuts). */
  shortcuts: string;
  isDestructive?: boolean;
  onClick: () => void;
}

/** An action on the selected points' card: its icon, its words, and its key at the right. */
export function CardAction({
  icon,
  label,
  keycap,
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
        'flex h-5 w-full items-center gap-2 rounded-md text-left text-sm/5',
        isDestructive ? 'font-medium text-para-text-danger' : 'font-medium text-text-primary',
      )}
    >
      <span aria-hidden className="flex size-5 shrink-0 items-center justify-center *:size-full">
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <span className="pointer-coarse:hidden">
        <SearchKeycap label={keycap} />
      </span>
    </button>
  );
}
