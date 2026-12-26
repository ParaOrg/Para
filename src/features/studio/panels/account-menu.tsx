import { useEffect, useId, useRef, useState } from 'react';

import { ChevronDownIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { AccountMenuList } from './account-menu-list';
import { useNewMenu } from './use-new-menu';

interface AccountMenuProps {
  /** Signed in as; null when signed out. */
  email: string | null;
  routes: number;
  hotspots: number;
  onSignIn: () => void;
  onChangePassword: () => void;
  onSignOut: () => void;
}

/** The email's first letter, as the button shows it; a question mark for an account with none. */
function initialOf(email: string): string {
  return email.charAt(0).toUpperCase() || '?';
}

/**
 * The account, at the Studio bar's right (AccountButton, Figma 5245:2767): signed in, a menu
 * button showing the email's first letter on pale purple and ▾, named "Account, <email>". Enter,
 * Space or ↓ open its menu on Change password, ↑ on Sign out; Escape closes it and hands the
 * focus back to the button, as a choice does. Signed out, it is a Sign in button, and a sign-out
 * from the menu puts the focus there.
 */
export function AccountMenu({
  email,
  routes,
  hotspots,
  onSignIn,
  onChangePassword,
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
      <button
        ref={signInRef}
        type="button"
        onClick={onSignIn}
        className="rounded-xl border border-para-border-default px-3 py-1.5 font-sn-pro text-sm/5 font-medium text-content-primary hover:bg-para-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
      >
        Sign in
      </button>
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
          'flex items-center gap-0.5 rounded-full py-0.5 pr-1.5 pl-0.5 focus-visible:outline-2 focus-visible:outline-para-border-focus',
          isOpen && 'bg-surface-tertiary',
        )}
      >
        <span className="grid size-7 place-items-center rounded-full bg-brand-surface-pale font-sn-pro text-sm/5 font-semibold text-brand-surface">
          {initialOf(email)}
        </span>
        <span className="size-4 shrink-0 text-content-primary *:size-full">
          <ChevronDownIcon />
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
