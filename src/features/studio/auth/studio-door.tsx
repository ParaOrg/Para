import type { ReactNode } from 'react';

import doorMap from './door-map.webp';

interface StudioDoorProps {
  /** The card at the door. */
  children: ReactNode;
}

/**
 * The studio's front door (Figma 63:6): a card over a map. The map is a drawing, not the map
 * itself: nothing of the studio loads before an editor signs in.
 */
export function StudioDoor({ children }: StudioDoorProps) {
  return (
    <div className="relative h-full w-full bg-para-surface-page">
      <img src={doorMap} alt="" className="absolute inset-0 size-full object-cover" />
      {children}
    </div>
  );
}
