import type { ReactNode } from 'react';

import { ErrorBoundary } from '@/shared/ui/error-boundary';

interface MapMarkProps {
  /** Flag a stop, which stands in the map's column of buttons. */
  mark: ReactNode;
}

/** Flag a stop where the map's locator would hold it, for as long as there is no map to do so. */
export function MapMark({ mark }: MapMarkProps) {
  return (
    <div className="absolute right-[var(--dock-right,0.75rem)] bottom-[calc(var(--dock-foot,0px)+var(--dock-gap,0.75rem))] z-[5] flex flex-col items-end gap-1">
      {/* Of its own: should the button be what failed, the page still stands. */}
      <ErrorBoundary fallback={null}>{mark}</ErrorBoundary>
    </div>
  );
}
