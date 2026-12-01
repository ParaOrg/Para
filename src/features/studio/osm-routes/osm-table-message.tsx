import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { COLUMN_COUNT } from './osm-route-table';

interface OsmTableMessageProps {
  icon: ReactNode;
  title: string;
  /** The line under the title; none when the title says it all. */
  text?: string;
  /** The one button that helps, with what it does; none when nothing would. */
  action?: { label: string; onClick: () => void };
  /** An error is said at once (role="alert"); the empty table quietly (role="status"). */
  isError?: boolean;
}

/**
 * The table's empty and error states (5001:4599, 5001:5613): an icon, what happened, what to do,
 * and the one button that does it, in place of the rows.
 */
export function OsmTableMessage({
  icon,
  title,
  text,
  action,
  isError = false,
}: OsmTableMessageProps) {
  return (
    <tr>
      <td colSpan={COLUMN_COUNT} className="h-52">
        <div
          role={isError ? 'alert' : 'status'}
          className="flex flex-col items-center gap-1 text-center"
        >
          <span aria-hidden className="mb-2 size-6 text-text-primary *:size-full">
            {icon}
          </span>
          <p className="text-sm/5 font-semibold text-text-primary">{title}</p>
          {text && <p className="text-xs/4 text-text-tertiary">{text}</p>}
          {action && (
            <span className="mt-2">
              <Button
                variant="secondary"
                size="small"
                label={action.label}
                onClick={action.onClick}
              />
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}
