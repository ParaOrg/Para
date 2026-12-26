import type { KeyboardEvent, ReactNode, Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { MENU, MENU_ITEM, MENU_WORDS } from '../common/menu-look';

/** One choice in a menu. */
export interface MenuChoice {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Destructive words, in Content/error. */
  isDestructive?: boolean;
}

interface MenuListProps {
  ref: Ref<HTMLDivElement>;
  id: string;
  /** The menu's name for a screen reader: its button's. */
  label: string;
  /** What the choices are, written over them. */
  heading?: string;
  choices: readonly MenuChoice[];
  /** Which edge of its button the menu lines up with. */
  align: 'left' | 'right';
  onChoose: (id: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

const ALIGN = { left: 'left-0', right: 'right-0' } satisfies Record<'left' | 'right', string>;

/** The menu a studio menu button opens under it (Figma 50:576). Its keyboard is its button's hook's (useNewMenu). */
export function MenuList({
  ref,
  id,
  label,
  heading,
  choices,
  align,
  onChoose,
  onKeyDown,
}: MenuListProps) {
  return (
    <div
      ref={ref}
      id={id}
      role="menu"
      tabIndex={-1}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(MENU, 'absolute top-full z-30 mt-1 flex w-52 flex-col', ALIGN[align])}
    >
      {heading && (
        <p aria-hidden className="px-2 pt-1 pb-2 text-sm/5 font-semibold text-para-text-primary">
          {heading}
        </p>
      )}
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          role="menuitem"
          onClick={() => onChoose(choice.id)}
          className={cn(MENU_ITEM, MENU_WORDS[choice.isDestructive ? 'destructive' : 'default'])}
        >
          {choice.icon && (
            <span aria-hidden className="size-4 shrink-0 *:size-full">
              {choice.icon}
            </span>
          )}
          {choice.label}
        </button>
      ))}
    </div>
  );
}
