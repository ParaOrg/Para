import { useId } from 'react';

import { RouteCardStack } from './route-card-stack';
import { compassWay } from '../model/compass-way';
import type { Livery } from '../model/liveries';
import type { Direction } from '../model/routes';
import { NEARBY_RADIUS_M, walkLabel, type RoutesNearby } from '../model/routes-nearby';

/** A place's routes go by the compass alone, as a hintuan's card's do: each lists the way it boards. */
const PLACE_WAY = compassWay(null);

/** What the sheet has to show: the routes near the point, or a request to zoom in. */
export type NearbyRoutesState =
  { kind: 'routes'; nearby: RoutesNearby<Direction> } | { kind: 'zoom-in' };

interface NearbyRoutesProps {
  /** "Near you" or "Around here" (nearbyTitle). */
  title: string;
  state: NearbyRoutesState;
  /** A route picked: its trip, wearing the card's colour. */
  onRoute: (v: Direction, livery: Livery) => void;
}

/** The line under the title: what was found, and that a walk is measured in a straight line. */
function summaryOf(state: NearbyRoutesState): string {
  if (state.kind === 'zoom-in') return 'Zoom in to see routes here.';
  if (state.nearby.places.length === 0) return 'No Para routes near here yet.';
  if (state.nearby.isWidened)
    return `Nothing within ${NEARBY_RADIUS_M} m. The nearest places to board:`;
  return `Places to board within ${NEARBY_RADIUS_M} m.`;
}

/**
 * The routes a commuter can catch near them, or around the map's centre circle, on the public
 * map's idle sheet above the explore cards: a heading per place to board, nearest first, with the
 * walk there, then its routes as RouteCards; a tap opens the trip. A look for now, from the
 * tokens: the owner designs it. The places scroll on their own, so the sheet keeps its two rests.
 */
export function NearbyRoutes({ title, state, onRoute }: NearbyRoutesProps) {
  const titleId = useId();
  const places = state.kind === 'routes' ? state.nearby.places : [];
  return (
    <section
      aria-labelledby={titleId}
      data-testid="nearby-routes"
      data-state={state.kind}
      className="flex flex-col bg-surface text-content-primary"
    >
      <header className="px-4 pt-3 pb-2">
        <h2 id={titleId} className="text-lg/6.5 font-bold">
          {title}
        </h2>
        <p className="text-sm text-content-secondary">{summaryOf(state)}</p>
      </header>
      {places.length > 0 && (
        // Its own scroll: a finger here scrolls the places, and the sheet is moved by its title.
        <div
          className="flex max-h-80 touch-pan-y flex-col overflow-y-auto overscroll-contain"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {places.map(({ hotspot, distanceM, directions }) => (
            <section key={hotspot.id} aria-label={`${hotspot.name}, ${walkLabel(distanceM)}`}>
              <h3 className="flex items-baseline gap-2 px-4 pt-3 pb-1 text-sm font-semibold">
                <span className="min-w-0 flex-1 truncate">{hotspot.name}</span>
                <span className="shrink-0 font-normal text-content-secondary">
                  {walkLabel(distanceM)}
                </span>
              </h3>
              <RouteCardStack
                routes={directions}
                back={false}
                listing="every-line"
                way={PLACE_WAY}
                onRoute={onRoute}
                testId="near"
              />
            </section>
          ))}
          <p className="px-4 py-2 text-xs text-content-tertiary">Walks are in a straight line.</p>
        </div>
      )}
    </section>
  );
}
