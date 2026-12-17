import { useId, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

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
  /** What follows the routes in the sheet, scrolling with them: the explore cards. */
  children?: ReactNode;
}

/**
 * The most the routes and what follows them take, under the title: about a third of a phone's
 * height, so the sheet, open whole, stands no taller than the explore cards alone did and the
 * map's centre (where the camera puts the commuter, and the circle) stays clear of it.
 */
const SCROLL_MAX_HEIGHT = 'max-h-[30dvh]';

/** The line under the title: what was found, and that a walk is measured in a straight line. */
function summaryOf(state: NearbyRoutesState): string {
  if (state.kind === 'zoom-in') return 'Zoom in to see routes here.';
  if (state.nearby.places.length === 0) return 'No Para routes near here yet.';
  if (state.nearby.isWidened)
    return `Nothing within ${NEARBY_RADIUS_M} m. The nearest places to board:`;
  return `Places to board within ${NEARBY_RADIUS_M} m.`;
}

/**
 * The routes a commuter can catch near them, or around the map's centre circle, leading the public
 * map's idle sheet: a heading per place to board, nearest first, with the walk there, then its
 * routes as RouteCards; a tap opens the trip. What follows them in the sheet (`children`, the
 * explore cards) scrolls with them under the title, the whole no taller than SCROLL_MAX_HEIGHT
 * allows, so the map's centre and the commuter on it stay in sight; a finger on the title moves the
 * sheet. A look for now, from the tokens: the owner designs it.
 */
export function NearbyRoutes({ title, state, onRoute, children }: NearbyRoutesProps) {
  const titleId = useId();
  const places = state.kind === 'routes' ? state.nearby.places : [];
  return (
    <div data-testid="nearby-routes" data-state={state.kind} className="flex min-h-0 flex-col">
      <header className="bg-surface px-4 pt-3 pb-2 text-content-primary">
        <h2 id={titleId} data-testid="nearby-title" className="text-lg/6.5 font-bold">
          {title}
        </h2>
        <p className="text-sm text-content-secondary">{summaryOf(state)}</p>
      </header>
      {/* Its own scroll: a finger here scrolls, and does not move the sheet. */}
      <div
        className={cn(
          'flex touch-pan-y flex-col overflow-y-auto overscroll-contain',
          SCROLL_MAX_HEIGHT,
        )}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {places.length > 0 && (
          <section aria-labelledby={titleId} className="bg-surface text-content-primary">
            {places.map(({ hotspot, distanceM, directions }, index) => (
              <section key={hotspot.id} aria-labelledby={`${titleId}-${index}`}>
                <h3
                  id={`${titleId}-${index}`}
                  className="flex items-baseline gap-2 px-4 pt-3 pb-1 text-sm font-semibold"
                >
                  <span className="min-w-0 flex-1 truncate">{hotspot.name}</span>
                  {/* Read out as "name, walk" rather than run together. */}
                  <span className="sr-only">, </span>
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
          </section>
        )}
        {children}
      </div>
    </div>
  );
}
