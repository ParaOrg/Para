import { cn } from '@/shared/utils/cn';

import { MENU_ITEM, MENU_WORDS } from '../common/menu-look';
import { StudioIcon, type StudioSign } from '../common/studio-icon';

interface AccountMenuItemProps {
  sign: StudioSign;
  label: string;
  onPress: () => void;
}

/** One choice of the account menu: 44 tall on a phone, 32 where the bar has its computer layout. */
export function AccountMenuItem({ sign, label, onPress }: AccountMenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onPress}
      className={cn(MENU_ITEM, MENU_WORDS.default, 'min-h-11 @bar-wide:min-h-0')}
    >
      <span className="size-4 shrink-0">
        <StudioIcon sign={sign} />
      </span>
      {label}
    </button>
  );
}
