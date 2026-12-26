import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, type ComponentProps } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { PlaceCard } from './place-card';
import { usePlaceFocus } from './use-place-focus';
import { AnchoredCard } from '../drawing/anchored-card';

interface PlaceCardOnMapProps extends ComponentProps<typeof PlaceCard> {
  map: MapLibreMap;
  at: LngLat;
  /** Opened with the keyboard: the focus goes into it. */
  isByKeyboard: boolean;
}

/** A place's card on its pin, on a screen with room for one over the map. */
export function PlaceCardOnMap({ map, at, isByKeyboard, ...card }: PlaceCardOnMapProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { key } = card.place;
  useEffect(() => {
    if (isByKeyboard) cardRef.current?.focus({ preventScroll: true });
  }, [isByKeyboard, key]);
  const focusMap = useCallback(() => map.getCanvas().focus({ preventScroll: true }), [map]);
  usePlaceFocus(cardRef, key, focusMap);
  return (
    <AnchoredCard map={map} at={at} room="recording">
      <div ref={cardRef} tabIndex={-1} className="rounded-2xl outline-none">
        <PlaceCard {...card} />
      </div>
    </AnchoredCard>
  );
}
