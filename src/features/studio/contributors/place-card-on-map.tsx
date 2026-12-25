import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useLayoutEffect, useRef, type ComponentProps } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { PlaceCard } from './place-card';
import { AnchoredCard } from '../drawing/anchored-card';

interface PlaceCardOnMapProps extends ComponentProps<typeof PlaceCard> {
  map: MapLibreMap;
  at: LngLat;
  /** Opened with the keyboard: the focus goes into it. */
  isByKeyboard: boolean;
}

/**
 * A place's card on its pin. It gives the focus back as it closes with the focus in it: to the
 * place on the strip, or, with the strip gone, to the map.
 */
export function PlaceCardOnMap({ map, at, isByKeyboard, ...card }: PlaceCardOnMapProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { key } = card.place;
  useEffect(() => {
    if (isByKeyboard) cardRef.current?.focus({ preventScroll: true });
  }, [isByKeyboard, key]);
  useLayoutEffect(() => {
    const el = cardRef.current;
    return () => {
      if (!el?.contains(document.activeElement)) return;
      // Once the page is up to date: another card, or the Playground, may take the focus first.
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        const mark = document.querySelector<HTMLElement>(`[data-mark="${key}"]`);
        (mark ?? map.getCanvas()).focus({ preventScroll: true });
      });
    };
  }, [map, key]);
  return (
    <AnchoredCard map={map} at={at} room="recording">
      <div ref={cardRef} tabIndex={-1} className="rounded-2xl outline-none">
        <PlaceCard {...card} />
      </div>
    </AnchoredCard>
  );
}
