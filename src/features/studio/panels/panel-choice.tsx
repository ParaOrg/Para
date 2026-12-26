import type { ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';

interface PanelChoiceProps {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  /** Hears the choice pointed at, by the mouse or the keyboard's focus, and left. */
  onPointedChange?: (isPointed: boolean) => void;
  'data-testid'?: string;
}

/** One of the ways on that a panel offers: its sign, its name, and what comes of it. */
export function PanelChoice({
  icon,
  title,
  description,
  onClick,
  onPointedChange,
  ...button
}: PanelChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerEnter={() => onPointedChange?.(true)}
      onPointerLeave={() => onPointedChange?.(false)}
      onFocus={() => onPointedChange?.(true)}
      onBlur={() => onPointedChange?.(false)}
      {...button}
      className="flex w-full items-center gap-3 rounded-xl border border-para-border-default bg-para-surface-default px-3 py-2.5 text-left hover:bg-para-surface-hover"
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-para-surface-selected text-para-icon-action *:size-5"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm/5 font-bold text-para-text-primary">{title}</span>
        <span className="text-sm/5 text-para-text-secondary">{description}</span>
      </span>
      <span aria-hidden className="size-4 shrink-0 -rotate-90 text-para-icon-secondary *:size-full">
        <ChevronDownIcon />
      </span>
    </button>
  );
}
