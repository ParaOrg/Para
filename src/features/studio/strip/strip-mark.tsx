import type { ReactNode } from 'react';

interface StripMarkLookProps {
  icon: ReactNode;
}

/** What stands on the strip's line looks like: its disc, ringed in white, 28 across. */
export function StripMarkLook({ icon }: StripMarkLookProps) {
  return (
    <span className="block size-7 rounded-full bg-para-surface-raised p-0.5 *:size-full">
      {icon}
    </span>
  );
}
