import { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { AccountMenuList } from './account-menu-list';
import { useNewMenu } from './use-new-menu';
import { StudioIcon } from '../common/studio-icon';

interface AccountMenuProps {
  /** Signed in as; null when signed out. */
  email: string | null;
  routes: number;
  hotspots: number;
  onSignIn: () => void;
  onChangePassword: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

/**
 * The account, at the Studio bar's right (Figma 63:1217): signed in, a menu button with a
 * person on it, violet while its menu is open, named "Account, <email>". Enter, Space or ↓ open the
 * menu on Change password, ↑ on Sign out; Escape closes it and hands the focus back to the button,
 * as a choice does. Signed out, it is a Sign in button, and a sign-out
 * from the menu puts the focus there.
 */
export function AccountMenu({
  email,
  routes,
  hotspots,
  onSignIn,
  onChangePassword,
  onOpenSettings,
  onSignOut,
}: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const { rootRef, triggerRef, menuRef, handleMenuKeyDown, handleTriggerKeyDown } = useNewMenu(
    isOpen,
    setIsOpen,
  );
  const signInRef = useRef<HTMLButtonElement>(null);
  const isSigningOutRef = useRef(false);

  // The menu button leaves with the session: its Sign in, which replaces it, takes the focus.
  useEffect(() => {
    if (email !== null || !isSigningOutRef.current) return;
    isSigningOutRef.current = false;
    signInRef.current?.focus();
  }, [email]);

  // A menu open when the session ended stays shut for the next one: set in the render, as React
  // asks of state that follows a prop.
  if (email === null && isOpen) setIsOpen(false);

  if (email === null) {
    return (
      <Button ref={signInRef} variant="secondary" size="small" label="Sign in" onClick={onSignIn} />
    );
  }

  const handleChoose = (choose: () => void) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    choose();
  };

  return (
    <div ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Account, ${email}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((was) => !was)}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          'grid size-11 place-items-center rounded-lg sm:size-10',
          isOpen
            ? 'bg-para-surface-selected text-para-icon-action'
            : 'text-para-icon-primary hover:bg-para-surface-hover active:bg-para-surface-pressed',
        )}
      >
        <span className="size-5">
          <StudioIcon sign="person" />
        </span>
      </button>
      {isOpen && (
        <AccountMenuList
          ref={menuRef}
          id={menuId}
          email={email}
          routes={routes}
          hotspots={hotspots}
          onChangePassword={() => handleChoose(onChangePassword)}
          onOpenSettings={() => handleChoose(onOpenSettings)}
          onSignOut={() =>
            handleChoose(() => {
              isSigningOutRef.current = true;
              onSignOut();
            })
          }
          onKeyDown={handleMenuKeyDown}
        />
      )}
    </div>
  );
}
