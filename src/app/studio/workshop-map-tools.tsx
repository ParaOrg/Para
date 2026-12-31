import type { MapLibreMap } from 'maplibre-gl';
import { useState, type ComponentProps } from 'react';

import { EditorLocation, type EditorLocator, type LocatorNote } from '@/features/locator';
import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import { useTerminalDots } from '@/features/routes/map/use-terminal-dots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import {
  boxesLeftMessage,
  type DraftTrip,
  LocateTool,
  type LocateState,
  MapTools,
  useBoxesLeft,
  type useDrawing,
  useMessage,
} from '@/features/studio';
import type { Turn } from '@/shared/hooks/commit-turn';

import { HAS_POSSIBLE_TERMINALS } from './studio-map-marks';
import { useWorkshopOverview } from './use-workshop-overview';

interface WorkshopMapToolsProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  /** What useRouteCards keeps. */
  routeCards: RouteCardsState<DirectionRow, HotspotRow>;
  /** The page's turn for the locator's camera, taken where the workshop's hooks stand. */
  cameraTurn: Turn;
  hushedAt: ComponentProps<typeof EditorLocation>['hushedAt'];
  draw: ReturnType<typeof useDrawing>;
  /** A route that is a draft only, open from its draft (useDraftTrip). */
  draftTrip: DraftTrip | null;
}

/** What the locator last said, and how many times: each says it again. */
interface SaidNote {
  note: LocatorNote;
  saying: number;
}

const LOCATE_STATE = {
  LocationOff: 'off',
  TrackOwnLocation: 'away',
  TrackedLocation: 'following',
  TracksTheMapBasedOnCompassFacing: 'turned',
} satisfies Record<EditorLocator['mode'], LocateState>;

/**
 * The map's tools with the editor's own place among them: the locator and the studio, which do
 * not know each other, meet here. What the locator has to say, and what a publish left to do at
 * its place (boxesLeftMessage), go to the studio's one place for messages.
 */
export function WorkshopMapTools({
  map,
  isMapLoaded,
  saved,
  hotspots,
  routeCards,
  cameraTurn,
  hushedAt,
  draw,
  draftTrip,
}: WorkshopMapToolsProps) {
  const { cards, camera } = routeCards;
  const { ride, clearOfOpen } = camera;
  const showOverview = useWorkshopOverview({
    map,
    draw,
    directions: saved.directions,
    routeCards,
    isRouteOpen: !!saved.selected || cards.choosing,
    draftTrip,
  });
  // OpenStreetMap's terminals as faint dots, for an editor placing Para's own (.scratch/terminals),
  // when HAS_POSSIBLE_TERMINALS is on.
  useTerminalDots(HAS_POSSIBLE_TERMINALS ? map : null);
  const [said, setSaid] = useState<SaidNote | null>(null);
  const handleNote = (note: LocatorNote | null) => {
    setSaid((last) => note && { note, saying: (last?.saying ?? 0) + 1 });
  };
  useMessage(
    'location',
    said && { tone: 'note', text: said.note.title, detail: said.note.body },
    said?.saying,
  );
  const boxesLeft = useBoxesLeft(() => void Promise.all([saved.reload(), hotspots.reload()]));
  useMessage('boxes-left', boxesLeftMessage(boxesLeft), boxesLeft.saying);

  return (
    <MapTools
      map={map}
      isMapLoaded={isMapLoaded}
      isDocked={cards.open || draftTrip !== null}
      onOverview={showOverview}
      locate={
        <EditorLocation
          map={map}
          snap={cards.snap}
          offset={clearOfOpen}
          cameraTurn={cameraTurn}
          picks={{
            pickedId: ride.pickedId,
            pinAt: ride.pinAt,
            place: hotspots.selected,
            trip: saved.selected,
            highlight: saved.highlight,
            candidates: saved.candidates,
            litDirections: saved.litDirections,
          }}
          hushedAt={hushedAt}
          onNote={handleNote}
        >
          {({ mode, status, hasCompass, heading, tap }) => (
            <LocateTool
              state={status === 'asking' ? 'asking' : LOCATE_STATE[mode]}
              canTurn={hasCompass}
              heading={heading}
              status={status}
              isDisabled={!map}
              onPress={tap}
            />
          )}
        </EditorLocation>
      }
    />
  );
}
