import { cn } from '@/shared/utils/cn';

import { STATUS_LABEL, type LineStatus } from './line-detail';

const COLOUR = {
  draft: 'text-content-warning',
  published: 'text-content-success',
  unsaved: 'text-special-orange-fill',
} satisfies Record<LineStatus, string>;

/**
 * What stands of the sidebar's route or hotspot, beside its heading (Figma 5448:3118): not saved
 * yet, a draft stored, or published. The word is the sign; the colour only goes with it.
 */
export function StatusPill({ status }: { status: LineStatus }) {
  return (
    <span
      className={cn(
        'rounded-full border border-current px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap',
        COLOUR[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
