import type { ReactNode } from 'react';

import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { WaitingSign, WarningSign } from '../common/map-signs';
import { noticeClasses } from '../common/status-look';

type LineNoticeKind = 'info' | 'warning' | 'waiting';

const ICONS: Record<LineNoticeKind, { sign: ReactNode; colour: string }> = {
  info: { sign: <InformationIcon />, colour: 'text-para-icon-info' },
  warning: { sign: <WarningSign />, colour: 'text-para-icon-warning' },
  waiting: { sign: <WaitingSign />, colour: 'text-para-icon-info' },
};

interface LineNoticeProps {
  kind: LineNoticeKind;
  text: string;
  /** What to do about it, when there is something to do. */
  action?: { label: string; onClick: () => void };
  testId?: string;
}

/**
 * Something the line being drawn has to say, in its panel (the studio's Figma, D7, D8, D11 and
 * D12): on grey, with its sign at the left and what can be done about it under it. It never blocks
 * a save.
 */
export function LineNotice({ kind, text, action, testId }: LineNoticeProps) {
  const { sign, colour } = ICONS[kind];
  return (
    <div
      data-testid={testId}
      className={cn('flex shrink-0 items-start gap-2 text-sm/5', noticeClasses('neutral'))}
    >
      <span aria-hidden className={cn('mt-px size-4.5 shrink-0 *:size-full', colour)}>
        {sign}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p className="text-para-text-primary">{text}</p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="rounded font-semibold text-para-text-action hover:underline"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
