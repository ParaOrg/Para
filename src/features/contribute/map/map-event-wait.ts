import type { MapLibreMap } from 'maplibre-gl';

/**
 * Settles true once the map fires `event` (`idle`: everything for the view drawn; `moveend`: the
 * camera stopped), false after `ms` or on abort.
 */
export function whenMap(
  map: MapLibreMap,
  event: 'idle' | 'moveend',
  ms: number,
  signal: AbortSignal,
): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (hasFired: boolean) => {
      clearTimeout(timer);
      map.off(event, handleEvent);
      signal.removeEventListener('abort', handleAbort);
      resolve(hasFired);
    };
    const timer = setTimeout(() => settle(false), ms);
    function handleEvent() {
      settle(true);
    }
    function handleAbort() {
      settle(false);
    }
    map.once(event, handleEvent);
    signal.addEventListener('abort', handleAbort);
  });
}
