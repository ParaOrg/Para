import type { MapLayerMouseEvent, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { drawOnEachStyle, onceStyled } from '@/features/routes/map/on-style';

import type { WayPoint } from './along-the-way';
import { PRESSED_LAYERS } from './pin-layers';
import { addLitPlace, removeLitPlace, setLitPlace } from './place-layers';
import type { PointedBy } from './use-pointed-place';

interface PlaceOnMap {
  /** The place to light; null for none. */
  lit: WayPoint | null;
  /** The pins answer a mouse and a press. */
  isActive: boolean;
  onPoint: (key: string | null, by: PointedBy) => void;
  onOpen: (key: string) => void;
}

const keyOf = (event: MapLayerMouseEvent): string | null => {
  const key: unknown = event.features?.[0]?.properties.key;
  return typeof key === 'string' && key !== '' ? key : null;
};

/** The opened recording's pins as the strip's other half: what is pointed at on one is lit on both. */
export function usePlaceOnMap(
  map: MapLibreMap | null,
  { lit, isActive, onPoint, onOpen }: PlaceOnMap,
): void {
  useEffect(() => {
    if (!map) return;
    const stop = drawOnEachStyle(map, () => {
      removeLitPlace(map);
      addLitPlace(map);
    });
    return () => {
      stop();
      onceStyled(map, () => removeLitPlace(map));
    };
  }, [map]);

  useEffect(() => {
    if (map) return drawOnEachStyle(map, () => setLitPlace(map, isActive ? lit : null));
  }, [map, lit, isActive]);

  useEffect(() => {
    if (!map || !isActive) return;
    const canvas = map.getCanvas();
    const layers = [...PRESSED_LAYERS];
    let over: string | null = null;
    const handleMove = (event: MapLayerMouseEvent) => {
      const key = keyOf(event);
      if (key === over) return;
      over = key;
      canvas.style.cursor = key === null ? '' : 'pointer';
      onPoint(key, 'mouse');
    };
    const handleLeave = () => {
      over = null;
      canvas.style.cursor = '';
      onPoint(null, 'mouse');
    };
    const handleClick = (event: MapLayerMouseEvent) => {
      const key = keyOf(event);
      if (key !== null) onOpen(key);
    };
    map.on('mousemove', layers, handleMove);
    map.on('mouseleave', layers, handleLeave);
    map.on('click', layers, handleClick);
    return () => {
      canvas.style.cursor = '';
      map.off('mousemove', layers, handleMove);
      map.off('mouseleave', layers, handleLeave);
      map.off('click', layers, handleClick);
    };
  }, [map, isActive, onPoint, onOpen]);
}
