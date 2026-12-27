import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { entranceSignUrl, entranceSignWidth } from '@/features/routes/cards/entrance-sign-svg';
import type { LngLat } from '@/shared/utils/geo';

import { isBehindDialog } from './is-behind-dialog';
import { entranceFor, type EntryPointLine } from './station-entry-points';

/** The sign's height on the pointer, as it will stand on the map. */
const SIGN_PX = 24;

/** The pointer carrying the sign of an entrance for both ways, held by its middle. */
function signCursor(line: EntryPointLine): string {
  const entrance = entranceFor(line, 'Both');
  const middle = Math.round(entranceSignWidth(entrance) / 2);
  return `url("${entranceSignUrl(entrance, SIGN_PX)}") ${middle} ${SIGN_PX / 2}, crosshair`;
}

interface UsePlacingOptions {
  /** The station's line while the next tap places an entry point; null when it does not. */
  line: EntryPointLine | null;
  onPlace: (at: LngLat) => void;
  onStop: () => void;
}

/**
 * The map while an entry point is being placed: a tap says where, a drag still pans, and Escape
 * stops. The drawing's own handlers are off meanwhile (use-drawing.ts), so no tap adds a corner.
 * Both callbacks must keep their identity.
 */
export function usePlacing(
  map: MapLibreMap | null,
  { line, onPlace, onStop }: UsePlacingOptions,
): void {
  useEffect(() => {
    if (!map || !line) return;
    const canvas = map.getCanvas();
    canvas.style.cursor = signCursor(line);
    // A quick pair of taps would zoom, and place two.
    map.doubleClickZoom.disable();
    const handleClick = (e: MapMouseEvent) => onPlace([e.lngLat.lng, e.lngLat.lat]);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !isBehindDialog()) onStop();
    };
    map.on('click', handleClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      map.off('click', handleClick);
      window.removeEventListener('keydown', handleKeyDown);
      map.doubleClickZoom.enable();
      canvas.style.cursor = '';
    };
  }, [map, line, onPlace, onStop]);
}
