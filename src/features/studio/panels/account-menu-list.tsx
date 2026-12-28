import { useId, type KeyboardEvent, type Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { AccountMenuItem } from './account-menu-item';
import { MENU_ARRIVAL } from '../common/menu-look';

interface AccountMenuListProps {
  ref: Ref<HTMLDivElement>;
  id: string;
  email: string;
  routes: number;
  hotspots: number;
  onChangePassword: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/** "12 routes · 31 hotspots", each counted in words; empty while no route is saved. */
function countsLine(routes: number, hotspots: number): string {
  if (routes === 0) return '';
  const routeWords = `${routes} ${routes === 1 ? 'route' : 'routes'}`;
  if (hotspots === 0) return routeWords;
  return `${routeWords} · ${hotspots} ${hotspots === 1 ? 'hotspot' : 'hotspots'}`;
}

/**
 * The account menu under its button (Figma 63:1217): who is signed in and what is
 * saved, which is not a choice but the menu's name, then Change password, Settings and, apart, Sign
 * out.
 * Under the bar, 8 below it: right-aligned and 280 across where the bar (the nearest container)
 * has its computer layout (`@bar-wide`), its width less 16 each side on a phone. Its keyboard is
 * its button's (AccountMenu, useNewMenu).
 */
export function AccountMenuList({
  ref,
  id,
  email,
  routes,
  hotspots,
  onChangePassword,
  onOpenSettings,
  onSignOut,
  onKeyDown,
}: AccountMenuListProps) {
  const headerId = useId();
  const counts = countsLine(routes, hotspots);
  return (
    <div
      ref={ref}
      id={id}
      role="menu"
      tabIndex={-1}
      aria-labelledby={headerId}
      onKeyDown={onKeyDown}
      className={cn(
        MENU_ARRIVAL,
        'absolute inset-x-4 top-full z-10 mt-2 flex flex-col rounded-2xl bg-para-surface-default p-1 shadow-large @bar-wide:left-auto @bar-wide:w-70',
      )}
    >
      <div id={headerId} className="flex flex-col gap-0.5 px-3 py-2.5 font-sn-pro">
        <p className="text-xs/4 font-medium text-para-text-secondary">Signed in as</p>
        <p className="text-base/6 font-semibold wrap-anywhere text-para-text-primary">{email}</p>
        {counts !== '' && <p className="text-sm/5 text-para-text-secondary">{counts}</p>}
      </div>
      <div className="my-1 h-px bg-para-border-subtle" />
      <AccountMenuItem sign="lock" label="Change password" onPress={onChangePassword} />
      <AccountMenuItem sign="cog" label="Settings" onPress={onOpenSettings} />
      <div className="my-1 h-px bg-para-border-subtle" />
      <AccountMenuItem sign="sign-out" label="Sign out" onPress={onSignOut} />
    </div>
  );
}
