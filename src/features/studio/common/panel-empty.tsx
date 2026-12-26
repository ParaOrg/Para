import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

type EmptyTone = 'neutral' | 'danger';

const SIGN_LOOK = {
  neutral: 'bg-para-surface-sunken text-para-icon-secondary',
  danger: 'bg-para-status-danger text-para-icon-danger',
} satisfies Record<EmptyTone, string>;

interface PanelEmptyProps {
  icon: ReactNode;
  tone?: EmptyTone;
  title: string;
  detail: string;
  /** The way on; none where there is nothing to do about it here. */
  action?: { label: string; onPress: () => void };
}

/** A panel with nothing to list, or nothing read (Figma 50:1082): why, and the way on. */
export function PanelEmpty({ icon, tone = 'neutral', title, detail, action }: PanelEmptyProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className="flex flex-col items-center gap-4 py-4 text-center"
    >
      <span
        aria-hidden
        className={cn('grid size-12 place-items-center rounded-xl *:size-6', SIGN_LOOK[tone])}
      >
        {icon}
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-base/6 font-semibold text-para-text-primary">{title}</p>
        <p className="text-sm/5 text-para-text-secondary">{detail}</p>
      </div>
      {action && <Button variant="secondary" label={action.label} onClick={action.onPress} />}
    </div>
  );
}
