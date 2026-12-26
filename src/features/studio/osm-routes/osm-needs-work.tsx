import type { ReactNode } from 'react';

import { StudioIcon } from '../common/studio-icon';

interface OsmNeedsWorkProps {
  children: ReactNode;
}

/** What a route needs before it is traced: amber words after a warning sign, so never colour alone. */
export function OsmNeedsWork({ children }: OsmNeedsWorkProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-sm/5 font-semibold text-para-text-warning">
      <span aria-hidden className="size-3.5 shrink-0">
        <StudioIcon sign="warning" />
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}
