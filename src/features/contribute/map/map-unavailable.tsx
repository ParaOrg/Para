import { useEffect, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ErrorBoundary } from '@/shared/ui/error-boundary';

import { AmberNotice } from '../screens/amber-notice';

interface MapUnavailableProps {
  /** Flag a stop, which stands in the map's column of buttons: a ride can be flagged without the map. */
  mark: ReactNode;
  /** Draws the map afresh: on a tap, or by itself once the phone has a signal back. */
  onTryAgain: () => void;
}

/**
 * Stands in the map's place when it could not be fetched, or failed as it drew. The recorder is not the map's, so a ride
 * goes on under it, its card and its flag button working. No Figma frame draws this yet.
 */
export function MapUnavailable({ mark, onTryAgain }: MapUnavailableProps) {
  useEffect(() => {
    window.addEventListener('online', onTryAgain);
    return () => window.removeEventListener('online', onTryAgain);
  }, [onTryAgain]);

  return (
    <>
      <div
        role="alert"
        className="absolute inset-x-4 top-[calc(var(--map-safe-top,0px)+1rem)] z-[5] flex flex-col gap-2"
      >
        <AmberNotice
          place="map"
          icon="info"
          title="The map couldn’t be drawn"
          body="Recording works without it."
        />
        <Button variant="secondary" label="Try again" onClick={onTryAgain} />
      </div>
      <div className="absolute right-[var(--dock-right,0.75rem)] bottom-[calc(var(--dock-foot,0px)+var(--dock-gap,0.75rem))] z-[5] flex flex-col items-end gap-1">
        {/* Of its own: should the button be what failed, the notice still stands. */}
        <ErrorBoundary fallback={null}>{mark}</ErrorBoundary>
      </div>
    </>
  );
}
