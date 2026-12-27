import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { placeCard, type CardPlace, type CardSide } from './card-placement';

/**
 * Keeps a card on its point (card-placement.ts) as the map moves and as either changes size.
 * `sides` are the ones it is tried on, in turn; `roomRef` is the box the card may stand in, `cardRef` the card; the place is null until both
 * have been measured.
 */
export function useCardPlace(map: MapLibreMap, at: LngLat, sides: readonly CardSide[]) {
  const roomRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CardPlace | null>(null);
  const [lng, lat] = at;

  useLayoutEffect(() => {
    const [room, card] = [roomRef.current, cardRef.current];
    if (!room || !card) return;
    const measure = () => {
      const onMap = map.project([lng, lat]);
      const [mapBox, roomBox] = [
        map.getContainer().getBoundingClientRect(),
        room.getBoundingClientRect(),
      ];
      const point = {
        x: onMap.x + mapBox.left - roomBox.left,
        y: onMap.y + mapBox.top - roomBox.top,
      };
      // Its laid-out size: a transform on it, or the page's zoom, is not the card's own.
      setPlace(
        placeCard(point, { width: card.offsetWidth, height: card.offsetHeight }, roomBox, sides),
      );
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(room);
    resized.observe(card);
    map.on('move', measure);
    return () => {
      resized.disconnect();
      map.off('move', measure);
    };
  }, [map, lng, lat, sides]);

  return { roomRef, cardRef, place };
}
