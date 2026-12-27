import type { ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

interface StartHereProps {
  /** New (NewMenu). */
  children: ReactNode;
  /** The map is there: Drafts and Signboards show theirs on it. */
  isReady: boolean;
  isSignedIn: boolean;
  /** How many drafts there are; null until they are read. */
  draftCount: number | null;
  onShowDrafts: () => void;
  /** Opens the signboard library. */
  onShowSignboards: () => void;
  /** Out of sight while the library has the corner, folded away or not. */
  isAway?: boolean;
  onSignIn: () => void;
}

/**
 * Where an editor starts (Figma B1, 66:4930; N3, 170:456): New, Drafts and Signboards, in the map's corner under the bar,
 * and on a phone at its foot, under the thumb. Signed out, Sign in stands in the last two's place. On a
 * phone they step aside for a card's sheet, which needs that foot, and anywhere for a panel or the
 * picker a route starts from, which stand in the corner.
 */
export function StartHere({
  children,
  isReady,
  isSignedIn,
  draftCount,
  onShowDrafts,
  onShowSignboards,
  isAway = false,
  onSignIn,
}: StartHereProps) {
  return (
    <div
      data-start-here
      className={cn(
        'absolute right-[calc(0.75rem+env(safe-area-inset-right))] bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-10 flex gap-2 group-has-data-start-picker/map:invisible max-sm:group-has-data-map-foot-card/map:invisible max-sm:group-has-[[role=dialog]:not([hidden])]/map:invisible sm:top-3 sm:right-auto sm:bottom-auto sm:left-[calc(0.75rem+env(safe-area-inset-left))] sm:group-has-[[data-floats=card]:not([hidden])]/map:invisible lg:top-4 lg:left-4',
        isAway && 'invisible',
      )}
    >
      {children}
      {isSignedIn ? (
        <>
          <Button
            variant="secondary"
            disabled={!isReady}
            label={draftCount ? `Drafts · ${draftCount}` : 'Drafts'}
            onClick={onShowDrafts}
          />
          <Button
            variant="secondary"
            disabled={!isReady}
            label="Signboards"
            onClick={onShowSignboards}
          />
        </>
      ) : (
        <Button variant="secondary" label="Sign in" onClick={onSignIn} />
      )}
    </div>
  );
}
