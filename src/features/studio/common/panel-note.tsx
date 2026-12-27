import type { ComponentType, ReactNode } from 'react';

import { AlertCircleIcon, EyeClosedIcon } from '@/design-system/primitives/field-icons';
import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { BusySpinner } from './busy-spinner';
import { StudioIcon } from './studio-icon';

type NoteTone =
  | 'problem'
  | 'locked'
  | 'busy'
  | 'warning'
  | 'passed'
  | 'info'
  | 'mind'
  | 'offline'
  | 'unsent'
  | 'tap'
  | 'cut'
  | 'hidden'
  | 'wait';

const SIGN = {
  problem: AlertCircleIcon,
  warning: () => <StudioIcon sign="warning" />,
  info: InformationIcon,
  offline: () => <StudioIcon sign="offline" />,
  // The offline sign in the warning's colour: what was pressed has still to be done.
  unsent: () => <StudioIcon sign="offline" />,
  // An i in the warning's colour: nothing is wrong, but it decides what to do next.
  mind: InformationIcon,
  tap: () => <StudioIcon sign="tap" />,
  locked: () => <StudioIcon sign="lock" />,
  passed: () => <StudioIcon sign="passed" />,
  busy: BusySpinner,
  cut: () => <StudioIcon sign="scissors" />,
  hidden: EyeClosedIcon,
  wait: () => <StudioIcon sign="clock" />,
} satisfies Record<NoteTone, ComponentType>;

const COLOUR = {
  problem: 'text-para-icon-danger',
  warning: 'text-para-icon-warning',
  info: 'text-para-text-info',
  offline: 'text-para-icon-secondary',
  unsent: 'text-para-icon-warning',
  mind: 'text-para-icon-warning',
  tap: 'text-para-text-action',
  locked: 'text-para-icon-secondary',
  passed: 'text-para-icon-success',
  busy: 'text-para-icon-secondary',
  cut: 'text-para-icon-secondary',
  hidden: 'text-para-icon-secondary',
  wait: 'text-para-icon-secondary',
} satisfies Record<NoteTone, string>;

interface PanelNoteProps {
  tone: NoteTone;
  children: ReactNode;
  /** What can be done about it, under the words. */
  action?: { label: string; onPress: () => void; isDisabled?: boolean };
  /** Buttons of its own, where one word is not enough. */
  footer?: ReactNode;
  /** How it is read out, when not by its tone; `presentation` inside a region that reads it. */
  role?: 'alert' | 'status' | 'presentation';
  testId?: string;
}

/**
 * What a panel has to say about the thing in it (Figma 50:1524): a sign and its words on a grey
 * ground, and under them what can be done. A problem is read out at once, the rest in turn.
 */
export function PanelNote({
  tone,
  children,
  action,
  footer,
  role = tone === 'problem' ? 'alert' : 'status',
  testId,
}: PanelNoteProps) {
  const Sign = SIGN[tone];
  return (
    <div
      role={role}
      data-testid={testId}
      className="flex w-full gap-2 rounded-lg bg-para-surface-sunken px-3 py-2.5 font-sn-pro text-sm/5 text-para-text-primary"
    >
      <span aria-hidden className={cn('mt-0.5 size-4 shrink-0 *:size-full', COLOUR[tone])}>
        <Sign />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="w-full break-words">{children}</div>
        {action && (
          <button
            type="button"
            onClick={action.onPress}
            disabled={action.isDisabled}
            className="rounded-sm font-semibold text-para-text-action hover:underline disabled:text-para-text-secondary disabled:no-underline"
          >
            {action.label}
          </button>
        )}
        {footer}
      </div>
    </div>
  );
}
