import type { MapLibreMap } from 'maplibre-gl';
import { useMemo, useState } from 'react';

import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { SearchPlace } from '@/features/routes/model/place-search';
import type { Direction } from '@/features/routes/model/routes';
import { PlaceSearch } from '@/features/routes/search/place-search';
import type { LoadLandmarks } from '@/features/routes/search/use-landmarks';
import type { LngLat } from '@/shared/utils/geo';

import { useWithPastedLocation } from './pasted-location-spot';
import { SearchMark } from './search-mark';
import { StoreCredit } from './store-credit';
import { StudioSearchFooter } from './studio-search-footer';
import { useStores, type LoadStores } from './use-stores';
import type { DraftRow } from '../data/review-schema';
import { searchableHotspots } from '../data/search-hotspots';
import { useReviewQuery } from '../data/use-review-query';

/** No drafts: one list, so the memo below holds while signed out. */
const NO_DRAFTS: readonly DraftRow[] = [];

interface StudioSearchProps {
  map: MapLibreMap | null;
  /** The studio's hotspots as the database holds them, unpublished ones too. */
  hotspots: readonly Hotspot[];
  /** Signed in: the drafts are read too, new places among them marked "Draft". */
  isSignedIn: boolean;
  directionsAt: (hotspotId: string) => readonly Direction[];
  /** A line is being drawn: a search then only moves the camera (decision 46). */
  isDrawing: boolean;
  /**
   * A saved hotspot chosen while nothing is drawn: its card, as a tap on its box opens it. Left
   * out on the Contributors map, which has no cards: there a hotspot only moves the camera.
   */
  onOpenHotspot?: (hotspotId: string) => void;
  /** Where the landmarks come from: the file unless given (stories). */
  loadLandmarks?: LoadLandmarks;
  /** Where the stores come from: the files unless given (stories). */
  loadStores?: LoadStores;
  /**
   * A route or place taken down or put back from the search (SubjectStatusList): the map reads
   * them again. Given on the workshop, signed in; without it the search lists none.
   */
  onSubjectChanged?: () => void;
}

/**
 * Place search in the studio (.scratch/place-search, ticket 05): the commuter's search over the
 * studio's own hotspots, drafts included, the OpenStreetMap landmarks, then Overture's and
 * OpenStreetMap's stores (useStores), and pasted coordinates or map links (StudioSearchFooter), at
 * the top of the workshop and the Contributors map, on a computer only. A saved hotspot opens its
 * card in the workshop; a draft, a landmark, anything on the Contributors map or found while a line
 * is drawn only moves the camera and leaves a dot until the search starts over or another result
 * is picked. It never touches the drawing or a draft, and offers no "make a hotspot here".
 */
export function StudioSearch({
  map,
  hotspots,
  isSignedIn,
  directionsAt,
  isDrawing,
  onOpenHotspot,
  loadLandmarks,
  loadStores,
  onSubjectChanged,
}: StudioSearchProps) {
  // Where the dot is, and which search put it there, so a second search on the same point shows
  // anew. It stays until the search starts over or another result is picked, as the commuter's
  // landmark pin does.
  const [mark, setMark] = useState<{ at: LngLat; id: number } | null>(null);

  const showMark = (at: LngLat) => setMark((last) => ({ at, id: (last?.id ?? 0) + 1 }));

  // Equal matches list nearest the map's centre, read as the editor types: a chain's nearest
  // branches first, and a category word's nearest places.
  const mapCentre = (): LngLat | null => {
    if (!map) return null;
    const { lng, lat } = map.getCenter();
    return [lng, lat];
  };

  // The stores and establishments, after the hotspots and landmarks: camera-only, as a landmark.
  const stores = useStores(loadStores);
  const { attribution } = stores;
  const spots = useWithPastedLocation({
    ...stores.source,
    credit: (listed) =>
      attribution && <StoreCredit sources={stores.sourcesOf(listed)} attribution={attribution} />,
    onPick: (spot) => {
      lookAt(map, spot.point);
      showMark(spot.point);
    },
  });

  // Signed out, none: a disabled query still answers with what an earlier sign-in left cached.
  const draftsRead = useReviewQuery({ isEnabled: isSignedIn }).data;
  const drafts = (isSignedIn && draftsRead) || NO_DRAFTS;
  // Memoised for a stable list: the search's own memo (useSearchRows) keys on it, and its landmark
  // match costs up to some 20 ms, while the workshop renders far more often than this changes.
  const searchable = useMemo(() => searchableHotspots(hotspots, drafts), [hotspots, drafts]);
  const isDraftPlace = (place: SearchPlace) =>
    place.hotspots.every((hotspot) => searchable.draftIds.has(hotspot.id));

  // A draft is not on the map and has no card yet; while drawing, nothing opens (decision 46).
  const handlePick = (hotspot: Hotspot) => {
    if (onOpenHotspot && !isDrawing && !searchable.draftIds.has(hotspot.id)) {
      setMark(null);
      onOpenHotspot(hotspot.id);
      return;
    }
    lookAt(map, hotspot.point.coordinates);
    showMark(hotspot.point.coordinates);
  };

  return (
    <>
      {/* Focus in the field starts reading the stores, so they are often ready by the first letter. */}
      <div
        data-testid="studio-search"
        onFocus={stores.source.ask}
        // Centred, but never over the Contributors panel at the map's left (16 in, 384 wide) or the
        // hotspot card: its left edge stays 8 past the panel's on a narrow computer. Under the route
        // list's controls (MapControlsDock's z-[5]), which share its top row beside the list.
        className="absolute top-4 left-[max(calc(50%-10rem),25.5rem)] z-[4] hidden w-80 rounded-xl bg-surface p-3 shadow-large @float:block"
      >
        <PlaceSearch
          hotspots={searchable.hotspots}
          directionsAt={directionsAt}
          whereNow={mapCentre}
          onPick={handlePick}
          onLookAt={(point) => lookAt(map, point)}
          onPickLandmark={(landmark) => showMark(landmark.point)}
          onSearchRestart={() => setMark(null)}
          noteOf={(place) => (isDraftPlace(place) ? 'Draft' : null)}
          loadLandmarks={loadLandmarks}
          spots={spots}
          renderAfterResults={(query) => (
            <StudioSearchFooter
              query={query}
              onSubjectChanged={isSignedIn ? onSubjectChanged : undefined}
            />
          )}
        />
      </div>
      {map && mark && <SearchMark key={mark.id} map={map} at={mark.at} />}
    </>
  );
}
