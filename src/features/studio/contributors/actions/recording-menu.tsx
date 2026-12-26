import { useId, useState, type ReactNode } from 'react';

import { EyeClosedIcon, EyeOpenIcon } from '@/design-system/primitives/field-icons';
import { IconButton } from '@/design-system/primitives/icon-button';
import { DeleteIcon } from '@/shared/ui/delete-icon';
import { ReloadIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { MENU, MENU_ITEM, MENU_WORDS } from '../../common/menu-look';
import { StudioIcon } from '../../common/studio-icon';
import { UndoIcon } from '../../drawing/draw-toolbar-icons';
import { MoreIcon } from '../../panels/route-line-icons';
import { useNewMenu } from '../../panels/use-new-menu';
import { phoneItem, type PhoneAction, type PhoneRead } from '../phone-words';

export type RecordingMenuAction = 'hide' | 'show' | 'delete' | Exclude<PhoneAction, null>;

const PHONE_ICON = {
  block: <StudioIcon sign="lock" />,
  unblock: <UndoIcon />,
  retry: <ReloadIcon />,
} satisfies Record<Exclude<PhoneAction, null>, ReactNode>;

interface RecordingMenuProps {
  isHidden: boolean;
  /** Null for a recording no longer linked to its phone: there is nothing to block. */
  phone: { code: string; read: PhoneRead } | null;
  onChoose: (action: RecordingMenuAction) => void;
}

/** The opened recording's ⋮ (the studio's Figma, J8): hide it, block its phone, delete it. */
export function RecordingMenu({ isHidden, phone, onChoose }: RecordingMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown } = useNewMenu(isOpen, setIsOpen);
  const phoneChoice = phone && phoneItem(phone.code, phone.read);
  const choose = (action: PhoneAction | RecordingMenuAction) => {
    if (action === null) return;
    // A read again is watched where it was asked for.
    if (action !== 'retry') {
      setIsOpen(false);
      triggerRef.current?.focus();
    }
    onChoose(action);
  };
  return (
    <div ref={rootRef} className="relative">
      <IconButton
        ref={triggerRef}
        variant="plain"
        size="small"
        icon={<MoreIcon />}
        label="More"
        tooltip="bottom"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((was) => !was)}
      />
      {isOpen && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label="More"
          onKeyDown={handleMenuKeyDown}
          className={cn(MENU, 'absolute top-full right-0 z-30 mt-1 flex w-60 flex-col p-1')}
        >
          <MenuItem
            icon={isHidden ? <EyeOpenIcon /> : <EyeClosedIcon />}
            label={isHidden ? 'Show again' : 'Hide this recording'}
            onChoose={() => choose(isHidden ? 'show' : 'hide')}
          />
          {phoneChoice && (
            <MenuItem
              icon={PHONE_ICON[phoneChoice.action ?? 'block']}
              label={phoneChoice.label}
              detail={phoneChoice.detail}
              isDisabled={phoneChoice.action === null}
              onChoose={() => choose(phoneChoice.action)}
            />
          )}
          <div role="separator" className="-mx-1 my-1 border-t border-para-border-subtle" />
          <MenuItem
            icon={<DeleteIcon />}
            label="Delete from Para"
            isDestructive
            onChoose={() => choose('delete')}
          />
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  icon: ReactNode;
  label: string;
  detail?: string;
  isDestructive?: boolean;
  /** Still reachable by the arrow keys, so a screen reader hears why. */
  isDisabled?: boolean;
  onChoose: () => void;
}

function MenuItem({
  icon,
  label,
  detail,
  isDestructive = false,
  isDisabled = false,
  onChoose,
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={isDisabled || undefined}
      onClick={onChoose}
      className={cn(
        MENU_ITEM,
        isDisabled
          ? 'text-para-text-tertiary'
          : MENU_WORDS[isDestructive ? 'destructive' : 'default'],
      )}
    >
      <span aria-hidden className="mt-0.5 size-4 shrink-0 self-start *:size-full">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{label}</span>
        {detail && (
          <span className="text-xs/4 font-medium wrap-break-word text-para-text-secondary">
            {detail}
          </span>
        )}
      </span>
    </button>
  );
}
