import { useId, useState } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { SWITCH_LABELS, SWITCH_OPTIONS, type SwitchOption } from './studio-map';
import { StudioViewIcon } from './studio-view-icon';
import { useNewMenu } from '../panels/use-new-menu';

interface ViewsMenuProps {
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** An option chosen: the menu has closed and the focus is back on its button. */
  onChange: (next: SwitchOption) => void;
}

const ROW = 'flex items-center gap-1 rounded-full font-sn-pro text-sm/5';

// The current view: pale purple and semibold, the others regular, so the weight marks it too.
const CURRENT = 'bg-brand-surface-pale font-semibold text-brand-surface';

/**
 * The map switch folded into one button on a phone, where its four options don't fit beside
 * "Studio" and the account (Figma 5246:3164): the current view, pale purple as the switch's
 * current option is, and ▾. It opens a menu of the four views under the bar, each a
 * menuitemradio, the current one checked, pale purple and semibold; a hover outlines a row rather
 * than filling it. On the narrowest phones the button's label gives way to an ellipsis first. Its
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
          CURRENT,
          'max-w-full py-1.5 pr-2 pl-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content-primary',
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
          className="absolute top-full left-1/2 z-10 mt-4.5 flex w-55 -translate-x-1/2 flex-col gap-0.5 rounded-xl border-0-6 border-border-primary bg-surface p-1.5 shadow-large"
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
                  'w-full py-2.5 pr-2 pl-3 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-content-primary',
                  isCurrent
                    ? CURRENT
                    : 'font-normal text-content-primary hover:inset-ring hover:inset-ring-border-primary',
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
