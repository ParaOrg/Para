import type { MapLibreMap } from 'maplibre-gl';
import { useContext } from 'react';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';
import {
  MapPlaceholder,
  StudioContributors,
  StudioPublicView,
  type ContributionStart,
  type useStudioMap,
} from '@/features/studio';

import { focusStudioView } from './focus-studio-view';
import { MapBandContext } from './map-band-context';

interface OtherMapsProps {
  studioView: ReturnType<typeof useStudioMap>;
  /** The Contributors map is on (CONTRIBUTIONS) and chosen. */
  isContributors: boolean;
  map: MapLibreMap | null;
  /** The hotspots on the map: the places a recording's stops are near. */
  hotspots: readonly Hotspot[];
  /** The approved routes' directions: the Public map shows one that waits for the publish. */
  directions: readonly Direction[];
  /** The left panel area beside the map, for the Contributors map's panel. */
  leftPanel: HTMLElement | null;
  /** The signed-in editor's id: a new editor's Contributors map starts afresh. */
  userId: string | undefined;
  isSignedIn: boolean;
  /** A line is being drawn in the Playground. */
  hasLine: boolean;
  onSignIn: () => void;
  onContributionStart: (start: ContributionStart) => void;
}

/**
 * The maps beside the Playground: the Contributors map, the Public map, and
 * the placeholder for one that is not on yet.
 */
export function OtherMaps({
  studioView,
  isContributors,
  map,
  hotspots,
  directions,
  leftPanel,
  userId,
  isSignedIn,
  hasLine,
  onSignIn,
  onContributionStart,
}: OtherMapsProps) {
  const { studioMap, chooseSwitchOption, onLook } = studioView;
  const bar = useContext(MapBandContext);
  const handleOpenPlayground = () => {
    chooseSwitchOption('playground');
    // The button that was pressed leaves with the placeholder; focus goes to the bar's switch.
    focusStudioView(bar?.current ?? null, 'playground');
  };
  return (
    <>
      {isContributors && (
        <StudioContributors
          key={userId}
          map={map}
          hotspots={hotspots}
          leftPanel={leftPanel}
          isSignedIn={isSignedIn}
          onSignIn={onSignIn}
          onOpenPlayground={handleOpenPlayground}
          onStart={onContributionStart}
        />
      )}
      {studioMap === 'public' ? (
        <StudioPublicView map={map} directions={directions} hotspots={hotspots} onLook={onLook} />
      ) : (
        !isContributors &&
        studioMap !== 'playground' && (
          <MapPlaceholder
            map={studioMap}
            hasLine={hasLine}
            onOpenPlayground={handleOpenPlayground}
          />
        )
      )}
    </>
  );
}
