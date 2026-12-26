import { useId, useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { IconButton } from '@/design-system/primitives/icon-button';
import { cn } from '@/shared/utils/cn';

import { MenuList, type MenuChoice } from './menu-list';
import { useNewMenu } from './use-new-menu';

interface MenuButtonProps {
  /** What the button says to a screen reader and in its tooltip. */
  label: string;
  icon: ReactNode;
  /** The icon alone, small beside a title (⋮) or a button's size among buttons; or its word, a row wide. */
  look: 'small-icon' | 'icon' | 'word';
  /** What the choices are, over them. */
  heading?: string;
  choices: readonly MenuChoice[];
  /** A choice picked: the menu has closed and focus is back on the button. */
  onChoose: (id: string) => void;
  disabled?: boolean;
}

const ICON_LOOK = {
  'small-icon': { variant: 'plain', size: 'small' },
  icon: { variant: 'special', size: 'base' },
} as const;

/**
 * A button that opens a menu under it, right-aligned (Figma 50:576): a route's Export and ⋮. The
 * arrows, Home and End move in it, Escape closes it and hands focus back (useNewMenu); a pick
 * closes it and hands focus back to the button too.
 */
export function MenuButton({
  label,
  icon,
  look,
  heading,
  choices,
  onChoose,
  disabled = false,
}: MenuButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown } = useNewMenu(isOpen, setIsOpen);
  const handleChoose = (id: string) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    onChoose(id);
  };
  const opener = {
    ref: triggerRef,
    label,
    disabled,
    'aria-haspopup': 'menu',
    'aria-expanded': isOpen,
    'aria-controls': isOpen ? menuId : undefined,
    onClick: () => setIsOpen((was) => !was),
  } as const;
  return (
    <div ref={rootRef} className={cn('relative', look === 'word' && 'flex w-full flex-col')}>
      {look === 'word' ? (
        <Button variant="secondary" firstIcon={icon} {...opener} />
      ) : (
        <IconButton {...ICON_LOOK[look]} icon={icon} tooltip="top" {...opener} />
      )}
      {isOpen && (
        <MenuList
          ref={menuRef}
          id={menuId}
          label={heading ?? label}
          heading={heading}
          choices={choices}
          align="right"
          onChoose={handleChoose}
          onKeyDown={handleMenuKeyDown}
        />
      )}
    </div>
  );
}
