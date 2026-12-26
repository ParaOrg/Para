import { useId, useState } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { SWITCH_LABELS, SWITCH_OPTIONS, type SwitchOption } from './studio-map';
import { StudioViewIcon } from './studio-view-icon';
import { MENU } from '../panels/menu-look';
import { useNewMenu } from '../panels/use-new-menu';

interface ViewsMenuProps {
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** An option chosen: the menu has closed and the focus is back on its button. */
  onChange: (next: SwitchOption) => void;
}

const ROW = 'flex items-center gap-1 font-sn-pro text-sm/5';

// The current view: pale violet and semibold, the others medium, so the weight marks it too.
const CURRENT = 'bg-para-surface-selected font-semibold text-para-text-action';

/**
 * The map switch folded into one button on a phone, where its four options don't fit beside
 * "Studio" and the account (Figma 5246:3164): the current view on the switch's
 * grey ground, and ▾. It opens a menu of the four views under the bar, each a
 * menuitemradio, the current one checked, pale violet and semibold. On the narrowest phones the button's label gives way to an ellipsis first. Its
 * keyboard is the studio's menus' (useNewMenu): ↓ or ↑ open it, the arrows, Home and End move,
 * Escape closes and hands the focus back; a choice closes it and hands the focus back too.
 */
export function ViewsMenu({ value, onChange }: ViewsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown, handleTriggerKeyDown } = useNewMenu(
    isOpen,
    setIsOpen,
  );
  const handleChoose = (option: SwitchOption) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    onChange(option);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-views-menu
        aria-label={`Studio view, ${SWITCH_LABELS[value]}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((was) => !was)}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          ROW,
          'max-w-full rounded-xl bg-para-surface-sunken py-1.5 pr-2 pl-2.5 font-semibold text-para-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus',
        )}
      >
        <StudioViewIcon option={value} />
        <span className="min-w-0 truncate">{SWITCH_LABELS[value]}</span>
        <span className="size-4 shrink-0 text-content-primary *:size-full">
          <ChevronDownIcon />
        </span>
      </button>
      {isOpen && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label="Studio view"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            MENU,
            'absolute top-full left-1/2 z-10 mt-4.5 flex w-55 -translate-x-1/2 flex-col gap-0.5',
          )}
        >
          {SWITCH_OPTIONS.map((option) => {
            const isCurrent = option === value;
            return (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                onClick={() => handleChoose(option)}
                className={cn(
                  ROW,
                  'w-full rounded-lg py-2.5 pr-2 pl-3 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-para-border-focus',
                  isCurrent
                    ? CURRENT
                    : 'font-medium text-para-text-primary hover:bg-para-surface-hover',
                )}
              >
                <StudioViewIcon option={option} />
                {SWITCH_LABELS[option]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
