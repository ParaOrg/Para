import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { StudioIcon } from '../common/studio-icon';

/** What went wrong, by its sign: something to look at, a wait, or no connection. */
export type AuthNoticeSign = 'alert' | 'clock' | 'offline';

interface AuthNoticeProps {
  sign?: AuthNoticeSign;
  title?: string;
  message: string;
  /** What to do about it, under the words. */
  action?: { label: string; onPress: () => void };
}

/**
 * A problem that is not about what was typed, on a line of its own (Figma 63:132): the fields stay
 * as they are, so nobody hunts for a wrong letter while the connection is down.
 */
export function AuthNotice({ sign = 'alert', title, message, action }: AuthNoticeProps) {
  return (
    <div role="alert" className="flex gap-2 rounded-xl bg-para-surface-sunken px-3 py-2.5">
      <span
        aria-hidden
        className="flex h-5 shrink-0 items-center text-para-icon-warning *:size-4.5"
      >
        <span className="*:size-full">
          {sign === 'alert' ? <AlertCircleIcon /> : <StudioIcon sign={sign} />}
        </span>
      </span>
      <div className="flex min-w-0 flex-col items-start gap-1 text-sm/5 text-para-text-primary">
        {title && <p className="font-semibold">{title}</p>}
        <p className={title ? 'text-para-text-secondary' : undefined}>{message}</p>
        {action && (
          <button
            type="button"
            onClick={action.onPress}
            className="rounded-sm font-semibold text-para-text-action hover:underline"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
