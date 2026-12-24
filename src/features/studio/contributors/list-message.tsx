import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

interface ListMessageProps {
  icon: ReactNode;
  /** An error's icon is red; its words are not. */
  isError?: boolean;
  title: string;
  detail?: string;
  /** What to do about it; none where there is nothing to do. */
  action?: { label: string; onAction: () => void };
}

/** What stands where the list would (6h): an icon, what happened, and a way on. */
export function ListMessage({ icon, isError = false, title, detail, action }: ListMessageProps) {
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className="flex flex-col items-center gap-2 px-6 pt-10 pb-6 text-center"
    >
      <span
        aria-hidden
        className={(isError ? 'text-text-error' : 'text-text-secondary') + ' size-8 *:size-full'}
      >
        {icon}
      </span>
      <p className="text-base/6 font-bold text-text-primary">{title}</p>
      {detail && <p className="text-sm/5 text-text-secondary">{detail}</p>}
      {action && (
        <div className="pt-1">
          <Button variant="secondary" size="small" label={action.label} onClick={action.onAction} />
        </div>
      )}
    </div>
  );
}
