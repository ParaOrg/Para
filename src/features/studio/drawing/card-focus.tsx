import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface CardFocusProps {
  map: MapLibreMap;
  children: ReactNode;
}

/**
 * Holds the card of what is selected, and gives the focus back when the card goes with the focus
 * in it, as after its Delete or Close: to what had it before, a row of the points list, or, with
 * that gone or out of sight, to the map. Never to the page, where the keyboard would start again;
 * and never from what has taken it meanwhile, as the form's next step does at Done.
 */
export function CardFocus({ map, children }: CardFocusProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (!card?.contains(document.activeElement)) return;
      // Once the page is up to date: a row deleted with its point is still there until then.
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        if (opener !== document.body) opener?.focus({ preventScroll: true });
        if (document.activeElement === document.body)
          map.getCanvas().focus({ preventScroll: true });
      });
    };
  }, [map]);
  return <div ref={cardRef}>{children}</div>;
}
