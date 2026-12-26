import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { LocationIcon } from '@/design-system/primitives/location-icon';
import { CloseIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { BusySpinner } from '../common/busy-spinner';
import { DoneSign, OfflineSign } from '../common/map-signs';
import type { MessageTone, StudioMessage } from '../common/messages';

const DARK = 'bg-para-surface-inverse text-para-text-inverse';

const TONE_LOOK = {
  done: DARK,
  busy: DARK,
  offline: DARK,
  problem: 'bg-para-status-danger text-para-text-primary',
  note: 'bg-para-surface-raised text-para-text-primary',
} satisfies Record<MessageTone, string>;

const TONE_ICON = {
  done: <DoneSign />,
  busy: <BusySpinner />,
  offline: <OfflineSign />,
  problem: <AlertCircleIcon />,
  note: <LocationIcon />,
} satisfies Record<MessageTone, ReactNode>;

interface ToastProps {
  message: StudioMessage;
  /** ✕; one under way has none, as it goes when the work is done. */
  onDismiss: () => void;
}

/**
 * One message of the studio (Figma B6, 66:6456): a dark pill, or a pale red one for a problem,
 * which is the one that is announced at once. What to do about it follows on a line of its own.
 */
export function Toast({ message, onDismiss }: ToastProps) {
  const { tone, text, detail, action } = message;
  const isProblem = tone === 'problem';
  return (
    <div
      role={isProblem ? 'alert' : undefined}
      data-testid="toast"
      className={cn(
        'pointer-events-auto flex min-h-11 w-fit max-w-160 items-start gap-3 rounded-xl py-2.5 pr-2 pl-4 font-sn-pro text-base/6 shadow-large max-sm:w-full',
        TONE_LOOK[tone],
      )}
    >
      <span
        aria-hidden
        className={cn('mt-0.5 size-5 shrink-0 *:size-full', isProblem && 'text-para-text-danger')}
      >
        {TONE_ICON[tone]}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-x-3 pr-2">
        <span className="min-w-0 font-medium">{text}</span>
        {detail && (
          <span
            className={cn(
              'w-full text-sm/5 whitespace-pre-line',
              tone === 'note' && 'text-para-text-secondary',
            )}
          >
            {detail}
          </span>
        )}
        {action && (
          <button
            type="button"
            onClick={action.onAction}
            className={cn(
              'rounded-sm font-bold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus',
              isProblem && 'text-para-text-danger',
            )}
          >
            {action.label}
          </button>
        )}
      </div>
      {tone !== 'busy' && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-my-0.5 grid size-7 shrink-0 place-items-center rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-current"
        >
          <span aria-hidden className="size-4 *:size-full">
            <CloseIcon />
          </span>
        </button>
      )}
    </div>
  );
}
