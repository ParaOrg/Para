import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { ArrowLeftIcon } from '@/shared/ui/arrow-left-icon';
import { cn } from '@/shared/utils/cn';

import type { TripBacksTo } from './use-public-route-cards';

interface TripBackButtonProps {
  map: MapLibreMap | null;
  /** What the open trip goes back to; null with no trip open, and no button. */
  backsTo: TripBacksTo | null;
  onBack: () => void;
}

const LABEL = {
  list: 'Back to the route list',
  place: 'Back to the place',
  'go-here': 'Back to Go here',
  near: 'Back to the routes nearby',
  map: 'Back to the map',
} satisfies Record<TripBacksTo, string>;

/** How long a press's place takes no other: a double tap's second tap comes within it. */
const SECOND_TAP_MS = 350;

/**
 * The way out of an open trip, at the map's top left on a phone (tripBackRoom keeps its room), and
 * on a wide map at the map's top beside the docked trip, first in the cards' row of controls. It
 * goes where the phone's Back does. As the trip goes, the button's place stays covered for a
 * moment: what comes back under the finger, a row or the map, is not what a double tap meant. The
 * focus goes back to the row the trip was opened from (useDialogFocus), or, with none, to the map.
 */
export function TripBackButton({ map, backsTo, onBack }: TripBackButtonProps) {
  const [isJustPressed, setIsJustPressed] = useState(false);
  useEffect(() => {
    if (!isJustPressed) return;
    const timer = window.setTimeout(() => setIsJustPressed(false), SECOND_TAP_MS);
    return () => window.clearTimeout(timer);
  }, [isJustPressed]);
  const handleClick = () => {
    if (isJustPressed) return;
    setIsJustPressed(true);
    onBack();
    requestAnimationFrame(() => {
      const isFocusLost = !document.activeElement || document.activeElement === document.body;
      if (isFocusLost) map?.getCanvas().focus({ preventScroll: true });
    });
  };
  if (!backsTo && !isJustPressed) return null;
  return (
    <div
      className={cn(
        'absolute top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--trip-drop,0rem))] left-[calc(1rem+env(safe-area-inset-left))] z-20 flex size-12 rounded-full',
        '@float:top-[calc(1rem+env(safe-area-inset-top)+var(--trip-drop,0rem))] @float:left-100',
      )}
    >
      {backsTo && (
        <IconButton
          size="large"
          icon={<ArrowLeftIcon />}
          label={LABEL[backsTo]}
          tooltip="top"
          data-testid="trip-back"
          onClick={handleClick}
        />
      )}
    </div>
  );
}
