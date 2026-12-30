import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';

import { isCoarsePointer } from '@/shared/utils/coarse-pointer';

import { BotCheck } from './bot-check';
import paraLogo from './para-logo.svg';
import type { Captcha } from './use-captcha';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';

interface AuthCardProps {
  title: string;
  /** The line under the heading. */
  detail?: string;
  /**
   * The studio's front door and what a link opens (Figma 63:6, 63:686): the Para logo over the
   * heading, and the map behind as it is. Every other card dims what it was opened over.
   */
  isDoor?: boolean;
  /** What ✕ and Escape do; without it there is no ✕, and Escape leaves the card open. */
  onDismiss?: () => void;
  /** The fields, in order; none for a card that only says something. */
  fields?: ReactNode;
  /** A problem that is about no field, on its own line under them (AuthNotice). */
  notice?: ReactNode;
  /** The bot check, under the fields and above the buttons, for a card that sends to Auth. */
  captcha?: Captcha;
  /** The buttons, the main one first. */
  actions: ReactNode;
  onSubmit: () => void;
}

/**
 * The studio's account card (Figma 63:6): the heading block, the fields, the bot check and the
 * buttons, full width one under the other.
 */
export function AuthCard({
  title,
  detail,
  isDoor = false,
  onDismiss,
  fields,
  notice,
  captcha,
  actions,
  onSubmit,
}: AuthCardProps) {
  const headingId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // The card opens for typing, and its ✕ comes before its fields: the first field takes the focus,
  // or the main button of a card that has none. Again when the card moves on (its title changes),
  // as what was pressed has gone. Not on touch, where it would open the keyboard unasked.
  useEffect(() => {
    if (isCoarsePointer) return;
    const first = formRef.current?.querySelector<HTMLElement>('input:not([hidden])');
    (first ?? formRef.current?.querySelector<HTMLElement>('[type="submit"]'))?.focus();
  }, [title]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <StudioDialog labelledBy={headingId} onDismiss={onDismiss} isDimmed={!isDoor}>
      <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5">
        <div className="flex flex-col gap-3">
          {isDoor && <img src={paraLogo} alt="" className="h-10 w-auto self-start" />}
          <DialogTitle id={headingId} title={title} detail={detail} onClose={onDismiss} />
        </div>
        {fields && <div className="flex flex-col gap-3">{fields}</div>}
        {notice}
        {captcha?.siteKey && (
          <BotCheck key={captcha.round} siteKey={captcha.siteKey} captcha={captcha} />
        )}
        <div className="flex flex-col gap-2">{actions}</div>
      </form>
    </StudioDialog>
  );
}
