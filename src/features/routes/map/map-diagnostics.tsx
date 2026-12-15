import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode } from 'react';

import { diagnose } from './diagnose';
import { MapFailureDiagnostics } from './map-failure-diagnostics';

/** MapView's `diagnostics`: an editor's account of a map that did not load. */
export interface MapDiagnostics {
  /** The map, as it is made and before any of its events: what it does is recorded. */
  watch: (map: MapLibreMap) => void;
  /** The load failed with `message`: what the editor reads under Try again, once it is known. */
  explain: (message: string, styleUrl: string) => Promise<ReactNode>;
}

/** The stages a map goes through, each recorded the first time it fires. */
const LIFECYCLE = [
  'styledataloading',
  'styledata',
  'sourcedataloading',
  'sourcedata',
  'dataloading',
  'data',
  'render',
  'idle',
  'load',
  'error',
  'webglcontextlost',
] as const;

/** What the map's container held: its size, and its canvas's, or that there was none. */
function describeContainer(map: MapLibreMap | null): string {
  if (!map) return 'no map: MapLibre could not start';
  const container = map.getContainer();
  const canvas = container.querySelector('canvas');
  return (
    `container ${container.clientWidth}×${container.clientHeight}px, ` +
    (canvas
      ? `canvas ${canvas.width}×${canvas.height} (css ${canvas.clientWidth}×${canvas.clientHeight})`
      : 'NO canvas element')
  );
}

/**
 * The studio's diagnostics, so a silent failure at least says which stage it died in and what
 * the device answered: WebGL, the style's fetch, the container and the map's events. Only the
 * studio imports this; the public page's script carries none of it.
 */
export function mapDiagnostics(): MapDiagnostics {
  let watched: MapLibreMap | null = null;
  let events: string[] = [];
  return {
    watch: (map) => {
      watched = map;
      events = [];
      const startedAt = performance.now();
      for (const event of LIFECYCLE) {
        map.once(event, () => {
          events.push(`${event}@${Math.round(performance.now() - startedAt)}ms`);
        });
      }
    },
    explain: async (message, styleUrl) => (
      <MapFailureDiagnostics
        message={message}
        diagnosis={await diagnose(styleUrl)}
        dom={describeContainer(watched)}
        trace={[...events]}
        styleUrl={styleUrl}
      />
    ),
  };
}
