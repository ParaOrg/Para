import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, type ReactNode } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { bringIntoRoom } from './bring-into-room';
import type { CardPlace, CardSide } from './card-placement';
import { useCardPlace } from './use-card-place';
import { panelRoom } from '../common/draw-room';

/**
 * Where on the map a card may stand: a drawing's between its strip and the map's edges, and a
 * recording's clear of the panel over the map and the strip along its foot.
 */
const ROOM = {
  drawing:
    'right-4 left-[calc(1rem+var(--panel-room,0px))] top-[calc(1rem+var(--map-safe-top)+var(--draw-head-room,0px))] bottom-[calc(5.5rem+max(var(--dock-foot,0px),env(safe-area-inset-bottom)))] md:top-[calc(4.75rem+var(--map-safe-top))] md:bottom-4',
  recording:
    'inset-x-4 top-4 bottom-[calc(55%+1rem)] sm:bottom-[calc(1rem+var(--map-safe-bottom,0px))] sm:left-104 lg:left-4',
} as const;

/** The sides of its point a card is tried on, in turn. */
const SIDES = {
  drawing: ['below', 'above', 'right', 'left'],
  recording: ['above', 'below', 'right', 'left'],
} as const satisfies Record<keyof typeof ROOM, readonly CardSide[]>;

interface AnchoredCardProps {
  map: MapLibreMap;
  /** The point it stands on. */
  at: LngLat;
  room?: keyof typeof ROOM;
  children: ReactNode;
}

/** The pointer's edge of the card, by the side of the point the card is on. */
const POINTER_EDGE = {
  below: 'top-0',
  above: 'top-full',
  right: 'left-0',
  left: 'left-full',
} satisfies Record<CardSide, string>;

/**
 * A card that stands on a point of the map and follows it, in the room between the drawing's strip
 * and the map's edges (Figma 5448:3365). A point out of sight, as one picked on the points list
 * can be, is brought to the room's middle first; a recording's room is far smaller, and its point
 * is kept inside it.
 */
export function AnchoredCard({ map, at, room = 'drawing', children }: AnchoredCardProps) {
  const { roomRef, cardRef, place } = useCardPlace(map, at, SIDES[room]);
  const [lng, lat] = at;

  useEffect(() => {
    if (!roomRef.current) return;
    if (room === 'recording' || isOutOfSight(map, [lng, lat]))
      bringIntoRoom(map, [lng, lat], roomRef.current);
  }, [map, lng, lat, room, roomRef]);

  return (
    <div ref={roomRef} className={`pointer-events-none absolute z-10 ${ROOM[room]}`}>
      <div
        ref={cardRef}
        className="pointer-events-auto absolute w-76 max-w-full rounded-2xl bg-bg-surface shadow-large"
        // Until it has its place only see-through: hidden, it could not take the focus as it opens.
        style={place ? { left: place.left, top: place.top } : { opacity: 0 }}
      >
        {place && <Pointer place={place} />}
        <div className="relative rounded-2xl bg-bg-surface">{children}</div>
      </div>
    </div>
  );
}

/** Off the map, or under the drawing's panel over its left. */
function isOutOfSight(map: MapLibreMap, at: LngLat): boolean {
  return !map.getBounds().contains(at) || map.project(at).x < panelRoom(map);
}

/** The corner that points at the point: a square turned on its corner, half under the card. */
function Pointer({ place: { side, pointerAt } }: { place: CardPlace }) {
  const isAcross = side === 'below' || side === 'above';
  return (
    <span
      aria-hidden
      className={`absolute size-4 -translate-1/2 rotate-45 bg-bg-surface ${POINTER_EDGE[side]}`}
      style={isAcross ? { left: pointerAt } : { top: pointerAt }}
    />
  );
}
