import { useEffect, type ReactNode } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { Turnstile } from '@/shared/ui/turnstile';

import type { Captcha } from './use-captcha';

/** Sign in sits in the middle of the screen; the others start under the back button's row. */
type Placement = 'centre' | 'top';

/** Said where the button that needs the check is, only while Cloudflare is asking for a tap. */
const TAP_HINT = 'Tap the check at the bottom first';

const PLACEMENT = {
  centre: 'justify-center pt-[max(1.5rem,env(safe-area-inset-top))]',
  top: '',
} satisfies Record<Placement, string>;

interface AccountPageProps {
  /** The page's heading, as Figma writes it. */
  title: string;
  /** The line under the heading. */
  subtitle?: ReactNode;
  /** Above the heading, with its own space under it: Sign in's Para logo. */
  picture?: ReactNode;
  placement?: Placement;
  /** The arrow at the top left, on a 'top' page; none leaves its row empty. */
  onBack?: () => void;
  /**
   * The arrow waits while a request is out: leaving drops the request's answer, and a sign-up or
   * a code check signs the phone in whether or not the page is there to hear it.
   */
  isBackDisabled?: boolean;
  /** The fields, in order. */
  children: ReactNode;
  /** A line between the fields and the buttons, 48 from each: the code step's Resend. */
  afterFields?: ReactNode;
  /** One red line above the main button: what went wrong. */
  error: string | null;
  /**
   * The bot check, for the pages that sign in, make a user or send a code. It sits below every
   * button and shows only when Cloudflare needs a tap, so the page keeps Figma's spacing.
   */
  captcha?: Captcha;
  /** The buttons: the main one first. */
  actions: ReactNode;
  onSubmit: () => void;
}

/**
 * The onboarding pages' frame (Figma 4451:7904, 4461:646, 4461:4689, 4461:4762, 4461:5382): a
 * full page over the map, the heading block, the fields, the error line and the buttons, then the
 * bot check last of all.
 */
export function AccountPage({
  title,
  subtitle,
  picture,
  placement = 'top',
  onBack,
  isBackDisabled = false,
  children,
  afterFields,
  error,
  captcha,
  actions,
  onSubmit,
}: AccountPageProps) {
  const headingRef = useFocusHeading();
  const onToken = captcha?.onToken;
  const tapHint = captcha?.siteKey && captcha.needsTap && (
    <p role="status" className="text-sm/5 text-content-tertiary">
      {TAP_HINT}
    </p>
  );

  // The widget goes with the page; its token must not outlive it.
  useEffect(() => () => onToken?.(null), [onToken]);

  return (
    <section
      aria-labelledby="account-heading"
      className="absolute inset-0 z-20 overflow-y-auto bg-surface font-sn-pro text-content-primary"
    >
      <div
        className={
          'flex min-h-full flex-col gap-12 pb-[max(1.5rem,env(safe-area-inset-bottom))] ' +
          PLACEMENT[placement]
        }
      >
        {placement === 'top' && (
          <div className="box-content flex h-16 items-end px-4 pt-[env(safe-area-inset-top)]">
            {onBack && (
              <IconButton
                size="base"
                label="Back"
                icon={<ArrowLeftIcon />}
                disabled={isBackDisabled}
                onClick={onBack}
              />
            )}
          </div>
        )}
        <header className="flex flex-col items-center px-4">
          {picture}
          <div className="flex w-full flex-col gap-2 text-center">
            <h1
              id="account-heading"
              ref={headingRef}
              tabIndex={-1}
              className="text-3xl/9 font-bold outline-none"
            >
              {title}
            </h1>
            {subtitle && <p className="text-base-lower/6 text-content-tertiary">{subtitle}</p>}
          </div>
        </header>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className={'flex flex-col px-5 ' + (afterFields ? 'gap-12' : 'gap-8')}
        >
          <div className="flex flex-col gap-4">{children}</div>
          {/* On the code step only Resend needs the check, so its hint sits under Resend. */}
          {afterFields && (
            <div className="flex flex-col items-center gap-4">
              {afterFields}
              {tapHint}
            </div>
          )}
          <div className="relative flex flex-col gap-4">
            {error && (
              <p role="alert" className="text-sm/5 text-content-error">
                {error}
              </p>
            )}
            {!afterFields && tapHint}
            {actions}
            {/*
              Last on the page and last to take focus, under the buttons. Out of the flow, so the
              page keeps Figma's spacing whether or not Cloudflare draws anything.
            */}
            {captcha?.siteKey && (
              <div className="absolute inset-x-0 top-full pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <Turnstile
                  key={captcha.round}
                  siteKey={captcha.siteKey}
                  appearance="interaction-only"
                  onToken={captcha.onToken}
                  onNeedsTap={captcha.onNeedsTap}
                />
              </div>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
