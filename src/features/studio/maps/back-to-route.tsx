import type { MapLibreMap } from 'maplibre-gl';

import { useFocusMapOnHide } from '@/features/routes/map/use-focus-map-on-hide';
import { FRAMED_SHARE, slide } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

import { RouteSign } from '../common/map-signs';
import { RouteLetterIcon } from '../panels/new-menu-icons';

interface BackToRouteProps {
  /** The map has been moved away from the route, or the routes listed, that are open. */
  isShown: boolean;
  /** Several routes in a list, rather than one open. */
  isList: boolean;
  /** The list stands on the map's left, so the middle of what shows is right of it. */
  isBesideList: boolean;
  onBack: () => void;
  /** Its canvas takes the focus as the button goes, once the camera is there. */
  map: MapLibreMap | null;
}

/**
 * The way back to what is open, once the map has been moved away from it (Figma B8, 66:6781):
 * over the middle of what shows of the map, at its top on a computer and over the card's sheet
 * anywhere smaller. The card is as it was left; only the camera moves.
 */
export function BackToRoute({ isShown, isList, isBesideList, onBack, map }: BackToRouteProps) {
  const ref = useFocusMapOnHide(isShown, map);
  return (
    <div
      ref={ref}
      hidden={!isShown}
      data-testid="back-to-route"
      data-back-to-route
      data-dock-follower
      className="pointer-events-none absolute inset-0 z-[5] transition-[translate] duration-sheet ease-enter in-data-dock-dragging:transition-none motion-reduce:transition-none @float:translate-none!"
      style={{ translate: `0 max(var(--dock-y, 100%), ${slide(FRAMED_SHARE)})` }}
    >
      <button
        type="button"
        onClick={onBack}
        className={cn(
          'pointer-events-auto absolute bottom-full left-1/2 mb-3 flex h-9 -translate-x-1/2 items-center gap-2 rounded-full bg-para-action-primary px-3.5 font-sn-pro text-sm/5 font-semibold whitespace-nowrap text-para-text-on-action shadow-sm hover:bg-para-action-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus active:bg-para-action-primary-pressed @float:top-4 @float:bottom-auto @float:mb-0',
          isBesideList && '@float:left-[calc(50%+12.5rem)]',
        )}
      >
        <span aria-hidden className="size-4 *:size-full">
          {isList ? <RouteLetterIcon /> : <RouteSign />}
        </span>
        {isList ? 'Back to the route list' : 'Back to the route'}
      </button>
    </div>
  );
}
