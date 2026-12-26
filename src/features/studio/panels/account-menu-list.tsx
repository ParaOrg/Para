import { useId, type KeyboardEvent, type Ref } from 'react';

import { cn } from '@/shared/utils/cn';

import { MENU_ITEM, MENU_WORDS } from '../common/menu-look';

interface AccountMenuListProps {
  ref: Ref<HTMLDivElement>;
  id: string;
  email: string;
  routes: number;
  hotspots: number;
  onChangePassword: () => void;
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
 * The account menu under its button (AccountMenu, Figma 5245:2773): who is signed in and what is
 * saved, which is not a choice but the menu's name, then Change password and, apart, Sign out.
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
      className="absolute inset-x-4 top-full z-10 mt-2 flex flex-col rounded-xl bg-para-surface-raised py-1 shadow-large @bar-wide:left-auto @bar-wide:w-70"
    >
      <div id={headerId} className="flex flex-col gap-0.5 px-5 pt-2.5 pb-3 font-sn-pro">
        <p className="text-xs text-para-text-secondary">Signed in as</p>
        <p className="text-sm/5 font-medium break-all text-content-primary">{email}</p>
        {counts !== '' && <p className="text-xs text-content-tertiary">{counts}</p>}
      </div>
      <div className="h-px bg-border-primary" />
      <div className="px-2 py-1">
        <button
          type="button"
          role="menuitem"
          onClick={onChangePassword}
          className={cn(MENU_ITEM, MENU_WORDS.default)}
        >
          Change password
        </button>
      </div>
      <div className="h-px bg-border-primary" />
      <div className="px-2 py-1">
        <button
          type="button"
          role="menuitem"
          onClick={onSignOut}
          className={cn(MENU_ITEM, MENU_WORDS.default)}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
