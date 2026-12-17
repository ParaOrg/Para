import type { MapLibreMap } from 'maplibre-gl';
import { useRef } from 'react';

import { fitArea } from '@/features/routes/map/area-outline';
import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { HintuanNearHere } from '@/features/routes/model/landmark-goal';
import type { Direction } from '@/features/routes/model/routes';
import type { Landmark } from '@/features/routes/published/landmark-file-schema';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { PlaceSearch } from '@/features/routes/search/place-search';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import { useStreetSpots } from '@/features/routes/search/use-street-spots';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { barPlace, type BarPlace } from './sheet-top-under-search';

/** "Hide boundary" from @float, level with the bar's top as the notices place it. */
const BOUNDARY_FLOAT_TOP = {
  map: '@float:top-[calc(env(safe-area-inset-top)+1rem)]',
  offlinePill: '@float:top-[calc(env(safe-area-inset-top)+3.5rem)]',
  update: '@float:top-[calc(env(safe-area-inset-top)+7rem)]',
} satisfies Record<BarPlace, string>;

interface PlaceSearchBarProps {
  /** The map a landmark's pin goes on; none yet, no pin. */
  map: MapLibreMap | null;
  hotspots: readonly Hotspot[];
  directionsAt: (hotspotId: string) => readonly Direction[];
  whereNow: () => LngLat | null;
  onPick: (hotspot: Hotspot) => void;
  onLookAt: (point: LngLat) => void;
  /** "Go here" on a hintuan near a landmark (ticket 07). */
  onGoHere: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  /** The search started over: a landmark's "Go here" is let go. */
  onSearchRestart: () => void;
  /** The update card is up, 24 below the top and 76 tall folded (Notices): the bar goes 12 under it. */
  isUnderUpdate: boolean;
  /** The offline pill is up, top left on a wide map (Notices): the bar goes under it there. */
  isUnderOfflinePill: boolean;
  /**
   * A card is open. A phone's sheet would cover the bar, so it hides there until the owner
   * designs the two together; a wide map's cards float under it (`--sheet-float-top`).
   */
  isCardOpen: boolean;
}

/**
 * Where place search sits on the public map (.scratch/place-search, decision 2): across the top
 * of a phone's map; on a wide map, in the top-left corner, over the cards that float there.
 * Stepped down under the page's notices rather than over them. Beside Para's places and the
 * landmarks it lists OpenStreetMap's areas (a city outlined, with "Hide boundary" under the bar)
 * and streets (the camera fitted to the street).
 */
export function PlaceSearchBar({
  map,
  hotspots,
  directionsAt,
  whereNow,
  onPick,
  onLookAt,
  onGoHere,
  onSearchRestart,
  isUnderUpdate,
  isUnderOfflinePill,
  isCardOpen,
}: PlaceSearchBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const area = useAreaBoundary({ map });
  const streets = useStreetSpots((spot) => {
    if (spot.box) fitArea(map, spot.box);
    else lookAt(map, spot.point);
  });
  // "Hide boundary" and "Try again" go once pressed: focus goes back to the field, not the page.
  const focusField = () => barRef.current?.querySelector('input')?.focus();

  return (
    <>
      <div
        ref={barRef}
        data-testid="place-search"
        className={cn(
          // From @float the bar ends where the docked route list does: 16 in, 352 wide, 368.
          'absolute inset-x-4 z-10 rounded-xl bg-surface p-3 shadow-large @wide:right-auto @wide:w-80 @float:w-88',
          isCardOpen && 'hidden @float:block',
          // These tops and the bar's height at rest are summed in sheet-top-under-search.ts, for
          // the cards and the controls under the bar: change them together.
          isUnderUpdate
            ? 'top-[calc(env(safe-area-inset-top)+7rem)]'
            : 'top-[calc(env(safe-area-inset-top)+1rem)]',
          isUnderOfflinePill &&
            !isUnderUpdate &&
            '@wide:top-[calc(env(safe-area-inset-top)+3.5rem)]',
        )}
      >
        <PlaceSearch
          hotspots={hotspots}
          directionsAt={directionsAt}
          whereNow={whereNow}
          onPick={onPick}
          onLookAt={onLookAt}
          onGoHere={onGoHere}
          onSearchRestart={onSearchRestart}
          areas={area.areas}
          spots={streets}
          // Keyed on the landmark: another pick pops a fresh circle where it landed.
          renderLandmarkPin={(landmark) =>
            map && <LandmarkPin key={landmark.id} map={map} at={landmark.point} />
          }
        />
      </div>
      {/*
        "Hide boundary" and a boundary that didn't load, apart from the bar: the bar keeps its
        height, and they stay in sight with a card open, when a phone hides the bar. Under the
        bar, between the ⓘ and the map-style pill, dropped as they are (`--search-drop`), or in
        their row with the bar hidden; from @float, right of the bar and the cards under it, level
        with the bar. Under an open card's sheet, as the pill is; presses through the empty part
        reach the map.
      */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-18 z-[5] flex flex-col items-center gap-2 *:pointer-events-auto',
          'top-[calc(var(--map-safe-top,env(safe-area-inset-top))+1.5rem+var(--search-drop,var(--update-drop,0rem)))]',
          '@float:inset-x-auto @float:left-100 @float:items-start',
          BOUNDARY_FLOAT_TOP[barPlace(isUnderUpdate, isUnderOfflinePill)],
        )}
      >
        <AreaBoundary map={map} {...area.control} onReturnFocus={focusField} />
      </div>
    </>
  );
}
