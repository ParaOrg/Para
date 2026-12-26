import { useId, useState } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { SWITCH_LABELS, SWITCH_OPTIONS, type SwitchOption } from './studio-map';
import { MENU } from '../common/menu-look';
import { CheckIcon } from '../osm-routes/osm-table-icons';
import { useNewMenu } from '../panels/use-new-menu';

interface ViewsMenuProps {
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** An option chosen: the menu has closed and the focus is back on its button. */
  onChange: (next: SwitchOption) => void;
}

const ROW = 'flex items-center font-sn-pro text-sm/5';

/**
 * The map switch folded into one button on a phone, where its four options don't fit beside
 * "Studio" and the account (Figma B7, 66:6630): the current view on the switch's grey ground, and
 * ▾. It opens a menu of the four views under the bar, each a menuitemradio, the current one with
 * a check on a grey row. On the narrowest phones the button's label gives way to an ellipsis
 * first. Its keyboard is the studio's menus' (useNewMenu): ↓ or ↑ open it, the arrows, Home and End move,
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
          'max-w-full gap-1 rounded-[0.625rem] bg-para-surface-sunken px-2.5 py-1.5 font-semibold text-para-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus',
        )}
      >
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
          className={cn(MENU, 'absolute top-full left-0 z-10 mt-4 flex w-52 flex-col')}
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
                  'h-11 w-full gap-2 rounded-lg px-2 text-left font-medium text-para-text-primary outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-para-border-focus',
                  isCurrent ? 'bg-para-surface-sunken' : 'hover:bg-para-surface-hover',
                )}
              >
                <span aria-hidden className="size-5 shrink-0 *:size-full">
                  {isCurrent && <CheckIcon />}
                </span>
                {SWITCH_LABELS[option]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
