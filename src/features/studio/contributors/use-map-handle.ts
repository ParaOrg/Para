import { Marker, type MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import type { LngLat } from '@/shared/utils/geo';

/** What the map would take for a gesture of its own; a wheel over the handle still zooms it. */
const THE_MAP_HEARS = ['mousedown', 'touchstart', 'click', 'dblclick'] as const;

interface MapHandle {
  /** Dragged to a point of the map. */
  onDrag: (at: LngLat) => void;
  /** A key pressed on it; true once it is answered, and the map is not to hear it. */
  onKey: (key: string) => boolean;
}

/**
 * A handle on the map, dragged by a mouse or a finger and moved by the keyboard. Heard natively on
 * its element: the map listens round it, and would pan before React heard anything.
 */
export function useMapHandle(
  map: MapLibreMap,
  el: HTMLElement,
  at: LngLat,
  { onDrag, onKey }: MapHandle,
): void {
  const marker = useRef<Marker | null>(null);
  const latest = useRef({ onDrag, onKey, at });
  useEffect(() => {
    latest.current = { onDrag, onKey, at };
    marker.current?.setLngLat(at);
  });

  useEffect(() => {
    const m = new Marker({ element: el }).setLngLat(latest.current.at).addTo(map);
    marker.current = m;
    const stop = (event: Event) => event.stopPropagation();
    // From the handle's middle to where it was taken, so taking hold of it moves nothing.
    let grip = { x: 0, y: 0 };
    let holding: number | null = null;
    const under = ({ clientX, clientY }: PointerEvent) => {
      const box = map.getContainer().getBoundingClientRect();
      return { x: clientX - box.left, y: clientY - box.top };
    };
    const handleDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      holding = event.pointerId;
      el.setPointerCapture(event.pointerId);
      const middle = map.project(latest.current.at);
      const point = under(event);
      grip = { x: point.x - middle.x, y: point.y - middle.y };
    };
    const handleMove = (event: PointerEvent) => {
      if (event.pointerId !== holding) return;
      const point = under(event);
      const { lng, lat } = map.unproject([point.x - grip.x, point.y - grip.y]);
      latest.current.onDrag([lng, lat]);
    };
    const handleEnd = () => {
      holding = null;
    };
    const handleKey = (event: KeyboardEvent) => {
      if (!latest.current.onKey(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    for (const type of THE_MAP_HEARS) el.addEventListener(type, stop);
    el.addEventListener('pointerdown', handleDown);
    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerup', handleEnd);
    el.addEventListener('pointercancel', handleEnd);
    el.addEventListener('keydown', handleKey);
    return () => {
      m.remove();
      marker.current = null;
      for (const type of THE_MAP_HEARS) el.removeEventListener(type, stop);
      el.removeEventListener('pointerdown', handleDown);
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerup', handleEnd);
      el.removeEventListener('pointercancel', handleEnd);
      el.removeEventListener('keydown', handleKey);
    };
  }, [map, el]);
}
