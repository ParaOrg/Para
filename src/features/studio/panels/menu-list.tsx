import type { KeyboardEvent, Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { MENU, MENU_ITEM, MENU_WORDS } from '../common/menu-look';

/** One choice in a menu. */
export interface MenuChoice {
  id: string;
  label: string;
  /** Destructive words, in Content/error. */
  isDestructive?: boolean;
}

interface MenuListProps {
  ref: Ref<HTMLDivElement>;
  id: string;
  /** The menu's name for a screen reader: its button's. */
  label: string;
  choices: readonly MenuChoice[];
  /** Which edge of its button the menu lines up with. */
  align: 'left' | 'right';
  onChoose: (id: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

const ALIGN = { left: 'left-0', right: 'right-0' } satisfies Record<'left' | 'right', string>;

/**
 * The menu a studio menu button opens under it, in the New menu's look (new-menu.tsx), a
 * placeholder until the owner draws one. Its keyboard is its button's hook's (useNewMenu).
 */
export function MenuList({ ref, id, label, choices, align, onChoose, onKeyDown }: MenuListProps) {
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
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          role="menuitem"
          onClick={() => onChoose(choice.id)}
          className={cn(MENU_ITEM, MENU_WORDS[choice.isDestructive ? 'destructive' : 'default'])}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
