import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useMemo, useRef } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { SearchPlace } from '@/features/routes/model/place-search';
import type { Direction } from '@/features/routes/model/routes';
import type { StreetLoaders } from '@/features/routes/search/street-files';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import type { AreaLoaders } from '@/features/routes/search/use-areas';
import type { LoadLandmarks } from '@/features/routes/search/use-landmarks';

import { StudioSearchView } from './studio-search-view';
import { useSearchPicks } from './use-search-picks';
import { useSlashToFocus } from './use-slash-to-focus';
import { useStoreSpots } from './use-store-spots';
import type { LoadStores } from './use-stores';
import { useStudioPlaceSearch } from './use-studio-place-search';
import type { DraftRow } from '../data/review-schema';
import { searchableHotspots } from '../data/search-hotspots';
import { useReviewQuery } from '../data/use-review-query';

/** No drafts: one list, so the memo below holds while signed out. */
const NO_DRAFTS: readonly DraftRow[] = [];

interface StudioSearchProps {
  map: MapLibreMap | null;
  /** The Studio bar's place for the field (StudioTopBar's search slot); none, and none is drawn. */
  barSlot: HTMLElement | null;
  /** The studio's hotspots as the database holds them, unpublished ones too. */
  hotspots: readonly Hotspot[];
  /** Signed in: the drafts are read too, new places among them marked "Draft". */
  isSignedIn: boolean;
  /** The signed-in editor: their recent searches, kept in this browser. None while signed out. */
  editorId?: string;
  directionsAt: (hotspotId: string) => readonly Direction[];
  /** A line is being drawn: a search then only moves the camera (decision 46). */
  isDrawing: boolean;
  /**
   * A saved hotspot chosen while nothing is drawn: its card, as a tap on its box opens it. Left
   * out on the Contributors map, which has no cards: there a hotspot only moves the camera.
   */
  onOpenHotspot?: (hotspotId: string) => void;
  /** Where the landmarks, areas, stores and streets come from: the files unless given (stories). */
  loadLandmarks?: LoadLandmarks;
  loadAreas?: AreaLoaders;
  loadStores?: LoadStores;
  loadStreets?: StreetLoaders;
  /**
   * A route or place taken down or put back from the search (SubjectStatusList): the map reads
   * them again. Given on the workshop, signed in; without it the search lists none.
   */
  onSubjectChanged?: () => void;
}

/**
 * Place search in the studio (Studio search proposal, Figma 5114:2707), on the workshop and the
 * Contributors map, its field in the Studio bar (5300:3087): results in groups, Transit, Areas,
 * Places, Streets, narrowed by the scope chips, and the editor's recent searches before anything
 * is typed. A saved hotspot opens its card in the workshop; anything else, or anything found
 * while a line is drawn, only moves the camera and says on the map what was picked, with the
 * search's dot (or a city's outline) until the search starts over. It never touches the drawing
 * or a draft.
 */
export function StudioSearch({
  map,
  barSlot,
  hotspots,
  isSignedIn,
  editorId,
  ...props
}: StudioSearchProps) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  useSlashToFocus(fieldRef, openerRef);

  // Signed out, none: a disabled query still answers with what an earlier sign-in left cached.
  const draftsRead = useReviewQuery({ isEnabled: isSignedIn }).data;
  const drafts = (isSignedIn && draftsRead) || NO_DRAFTS;
  // Memoised for a stable list: the search's own memo (useSearchRows) keys on it, and its landmark
  // match costs up to some 20 ms, while the workshop renders far more often than this changes.
  const searchable = useMemo(() => searchableHotspots(hotspots, drafts), [hotspots, drafts]);

  // Stable while the drafts are: the search's rows memo keys on it (useSearchRows).
  const noteOf = useCallback(
    (place: SearchPlace) =>
      place.hotspots.every((hotspot) => searchable.draftIds.has(hotspot.id)) ? 'Draft' : null,
    [searchable.draftIds],
  );

  const picks = useSearchPicks({ map, searchable, ...props });
  const area = useAreaBoundary({ map, onMark: picks.showMark, load: props.loadAreas });
  const { spots, statusFor } = useStoreSpots(
    map,
    picks.showMark,
    props.loadStores,
    props.loadStreets,
  );

  const search = useStudioPlaceSearch({
    hotspots: searchable.hotspots,
    directionsAt: props.directionsAt,
    // Equal matches list nearest the map's centre: a chain's nearest branches first.
    whereNow: () => (map ? [map.getCenter().lng, map.getCenter().lat] : null),
    noteOf,
    loadLandmarks: props.loadLandmarks,
    areas: area.areas,
    spots,
    editorId: isSignedIn ? editorId : undefined,
    onPickRow: (row) => picks.pickRow(row, area.areas, spots),
    onPickRecent: (recent) => picks.pickRecent(recent, area.areas),
    onRestart: picks.forget,
    onClear: () => {
      picks.forget();
      if (area.control.boundary) area.control.onHide();
    },
  });

  return (
    <StudioSearchView
      map={map}
      barSlot={barSlot}
      search={search}
      fieldRef={fieldRef}
      openerRef={openerRef}
      area={area}
      spots={{ ...spots, ...statusFor(search.query) }}
      picked={picks.picked}
      mark={picks.mark}
      onFocus={search.ask}
      onSubjectChanged={isSignedIn ? props.onSubjectChanged : undefined}
    />
  );
}
