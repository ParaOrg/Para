import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, type ReactNode } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { CardPlace, CardSide } from './card-placement';
import { useCardPlace } from './use-card-place';

interface AnchoredCardProps {
  map: MapLibreMap;
  /** The point it stands on. */
  at: LngLat;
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
 * can be, is brought to the middle first.
 */
export function AnchoredCard({ map, at, children }: AnchoredCardProps) {
  const { roomRef, cardRef, place } = useCardPlace(map, at);
  const [lng, lat] = at;

  useEffect(() => {
    if (!map.getBounds().contains([lng, lat])) map.easeTo({ center: [lng, lat] });
  }, [map, lng, lat]);

  return (
    <div
      ref={roomRef}
      className="pointer-events-none absolute inset-x-4 top-[calc(1rem+var(--map-safe-top))] bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 @wide:top-[calc(4.75rem+var(--map-safe-top))] @wide:bottom-4"
    >
      <div
        ref={cardRef}
        className="pointer-events-auto absolute w-76 max-w-full rounded-2xl bg-bg-surface shadow-large"
        style={place ? { left: place.left, top: place.top } : { visibility: 'hidden' }}
      >
        {place && <Pointer place={place} />}
        <div className="relative rounded-2xl bg-bg-surface">{children}</div>
      </div>
    </div>
  );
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
