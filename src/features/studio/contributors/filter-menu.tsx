import { useId, useState } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import type { FilterOption } from './filter-options';
import { pillClasses } from './filter-pill-look';
import { MENU, MENU_ITEM, MENU_WORDS } from '../common/menu-look';
import { StudioIcon } from '../common/studio-icon';
import { useNewMenu } from '../panels/use-new-menu';

interface FilterMenuProps<TValue extends string | number> {
  /** What it narrows by, to a screen reader: the pill shows its choice alone. */
  label: string;
  value: TValue;
  options: readonly FilterOption<TValue>[];
  /** It leaves something out that is not left out at first. */
  isNarrowed: boolean;
  onChange: (value: TValue) => void;
}

/** A filter over the list (the studio's Figma, J2): a pill with its choice, opening the rest under it. */
export function FilterMenu<TValue extends string | number>({
  label,
  value,
  options,
  isNarrowed,
  onChange,
}: FilterMenuProps<TValue>) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown, handleTriggerKeyDown } = useNewMenu(
    isOpen,
    setIsOpen,
  );
  const handleChoose = (chosen: TValue) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    onChange(chosen);
  };
  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((was) => !was)}
        onKeyDown={handleTriggerKeyDown}
        className={pillClasses(isNarrowed)}
      >
        <span className="sr-only">{label}: </span>
        {options.find((option) => option.value === value)?.label}
        <span aria-hidden className="size-3.5 *:size-full">
          <ChevronDownIcon />
        </span>
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className={cn(MENU, 'absolute top-full left-0 z-30 mt-1 flex w-52 flex-col')}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              onClick={() => handleChoose(option.value)}
              className={cn(MENU_ITEM, MENU_WORDS.default)}
            >
              <span className="flex-1">{option.label}</span>
              {option.value === value && (
                <span aria-hidden className="size-4 text-para-icon-action *:size-full">
                  <StudioIcon sign="tick" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
