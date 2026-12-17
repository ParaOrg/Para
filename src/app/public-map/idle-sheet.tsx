import type { MapLibreMap } from 'maplibre-gl';
import { Suspense, useState } from 'react';

import { NearbyRoutes, type NearbyRoutesState } from '@/features/routes/cards/nearby-routes';
import { NearbyCircle } from '@/features/routes/map/nearby-circle';
import type { Hotspot, HotspotLink } from '@/features/routes/model/hotspots';
import type { Livery } from '@/features/routes/model/liveries';
import { passesModePicks, type ModePicks } from '@/features/routes/model/mode-filter';
import { nearbyTitle } from '@/features/routes/model/nearby-from';
import type { Direction } from '@/features/routes/model/routes';
import { routesNearby } from '@/features/routes/model/routes-nearby';
import type { Snap } from '@/shared/ui/sheet-gesture';

import { ExploreCards } from './lazy-parts';
import type { ExploreRest } from './use-explore-sheet';
import type { RoutesNear } from './use-routes-near';

interface IdleSheetProps {
  map: MapLibreMap | null;
  near: RoutesNear;
  /** The published map as the page holds it (useSavedRoutes, useSavedHotspots). */
  saved: { directions: readonly Direction[]; modePicks: ModePicks };
  hotspots: { hotspots: readonly Hotspot[]; links: readonly HotspotLink[] };
  /** Whether a route list, a hotspot's card or a trip is up, and the height one opens at. */
  cards: { open: boolean; setIdleSnap: (snap: Snap) => void };
  /** A route near picked: its trip, as a RouteCard anywhere opens it. */
  onRoute: (v: Direction, livery: Livery) => void;
  /** "Turn on location…" tapped (ExploreCards). */
  onLocate: () => void;
}

/** What the sheet shows above the explore cards: nothing while there is no point or no map yet. */
function stateOf({ near, saved, hotspots }: IdleSheetProps): NearbyRoutesState | null {
  if (!near.at || saved.directions.length === 0 || hotspots.hotspots.length === 0) return null;
  if (near.isFar) return { kind: 'zoom-in' };
  const { hotspots: boxes, links } = hotspots;
  // The modes the map is filtered to (MapFilter), so the list never offers a route the map hides.
  const keep = (v: Direction) => passesModePicks(v, saved.modePicks);
  const nearby = routesNearby(near.at, boxes, links, saved.directions, keep);
  return { kind: 'routes', nearby };
}

/**
 * The public map with nothing open: the routes near the commuter or around the centre circle
 * (NearbyRoutes) above the ways to explore and the donation card, in the one sheet
 * (ExploreCards); and the circle itself while the commuter looks around (NearbyCircle). Worked
 * out here, on the phone, from the published map the page already holds. Always drawn, so the
 * circle hears a move made while a card is up, and the sheet's rest outlives the cards.
 */
export function IdleSheet(props: IdleSheetProps) {
  const { map, near, cards, onRoute, onLocate } = props;
  // Whole on a first visit, then Low once a card has opened: back from a card, Low.
  const [rest, setRest] = useState<ExploreRest>('open');
  if (cards.open && rest === 'open') setRest('low');
  // Worked out only while the sheet shows: a card's moves render the page, and this with it.
  const state = cards.open ? null : stateOf(props);
  const title = near.from && nearbyTitle(near.from);
  return (
    <>
      <NearbyCircle
        map={map}
        isShown={near.isCircleShown && !cards.open}
        onMoved={near.handleMoved}
        onSettle={near.handleSettle}
      />
      {!cards.open && (
        <Suspense fallback={null}>
          <ExploreCards
            onLocate={onLocate}
            startsAt={rest}
            onRest={(snap) => cards.setIdleSnap(snap)}
            lead={
              state && title
                ? (exploreCards) => (
                    <NearbyRoutes title={title} state={state} onRoute={onRoute}>
                      {exploreCards}
                    </NearbyRoutes>
                  )
                : undefined
            }
          />
        </Suspense>
      )}
    </>
  );
}
