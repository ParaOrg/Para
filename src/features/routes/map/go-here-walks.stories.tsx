import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';

import {
  GO_HERE_WALK_HALO,
  GO_HERE_WALK_LINE,
  type GoHereWalkEnds,
  type StreetWalks,
} from './go-here-walk-layers';
import { GoHereWalks } from './go-here-walks';
import { LAYERS } from './layers';

import 'maplibre-gl/dist/maplibre-gl.css';

// A story's map has no MapView to say where MapLibre's worker is (map-view.tsx).
setWorkerUrl(maplibreWorkerUrl);

/** Sample ends near Cubao, as frame 11 draws them: a walk to board, a ride, a walk to the place. */
const WALKS: GoHereWalkEnds = {
  start: [121.0478, 14.6232],
  boardAt: [121.0502, 14.6198],
  getOffAt: [121.0583, 14.6125],
  place: [121.0601, 14.6106],
};

/** The walk to board round a corner, as the streets give it; the other found on none. */
const ROUND_A_CORNER: StreetWalks = {
  'to-board': {
    coordinates: [WALKS.start, [121.0502, 14.6232], WALKS.boardAt],
    metres: 640,
    straightBecause: null,
  },
};

declare global {
  interface Window {
    /** The story's map, for its play to ask what it drew. */
    __storyMap?: MapLibreMap;
  }
}

interface OnAMapProps {
  walks: GoHereWalkEnds | null;
  streetWalks: StreetWalks;
}

/**
 * The walks on a real map with an empty inline style, so the story fetches no tiles. The trip's
 * ride stands in for the routes' rim (LAYERS.routesCasing), which the walks wait for and lie
 * under, drawn in the lit line's colour between the two hintuans.
 */
function OnAMap({ walks, streetWalks }: OnAMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const created = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      // The whole trip in view, walks and all, as the trip's camera fits it.
      // South-west then north-east: the start is the north-west end, the place the south-east.
      bounds: [
        [WALKS.start[0], WALKS.place[1]],
        [WALKS.place[0], WALKS.start[1]],
      ],
      fitBoundsOptions: { padding: 40 },
      attributionControl: false,
    });
    created.once('load', () => {
      created.addSource('story-ride', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [WALKS.boardAt, WALKS.getOffAt] },
        },
      });
      created.addLayer({
        id: LAYERS.routesCasing,
        type: 'line',
        source: 'story-ride',
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': MAP_COLOURS['Map/RouteLine/surface-selected'],
          'line-width': 6,
        },
      });
      setMap(created);
    });
    window.__storyMap = created;
    return () => created.remove();
  }, []);
  return (
    <div ref={containerRef} className="h-[420px] w-full">
      {map && <GoHereWalks map={map} walks={walks} streetWalks={streetWalks} />}
    </div>
  );
}

const meta = {
  title: 'Features/Routes/GoHereWalks',
  component: OnAMap,
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { walks: WALKS, streetWalks: {} },
} satisfies Meta<typeof OnAMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The walks the map drew, by which walk each is. */
const drawnWalks = (): string[] => {
  const map = window.__storyMap;
  if (!map?.getLayer(GO_HERE_WALK_LINE)) return [];
  return map
    .queryRenderedFeatures({ layers: [GO_HERE_WALK_LINE] })
    .map((feature) => String(feature.properties.walk));
};

/** A trip open: the walk to board and the walk from the stop, dashed, either side of the ride. */
export const TripOpen: Story = {
  play: async () => {
    await waitFor(() => expect(new Set(drawnWalks())).toEqual(new Set(['to-board', 'from-stop'])));
  },
};

/** The walk to board found along the streets: the same dashes, round the corner. */
export const AlongTheStreets: Story = {
  args: { streetWalks: ROUND_A_CORNER },
  play: async () => {
    await waitFor(() => expect(new Set(drawnWalks())).toEqual(new Set(['to-board', 'from-stop'])));
    // At the corner, which the straight line cuts off.
    const map = window.__storyMap;
    const corner = map?.project([121.0502, 14.6232]);
    await expect(
      corner && map?.queryRenderedFeatures(corner, { layers: [GO_HERE_WALK_HALO] }).length,
    ).toBeGreaterThan(0);
  },
};

/** No trip open: nothing drawn. */
export const NoTrip: Story = {
  args: { walks: null },
  play: async () => {
    await waitFor(() => expect(window.__storyMap?.loaded()).toBe(true));
    await expect(drawnWalks()).toEqual([]);
  },
};

/** A trip that closes: the walks drawn, then gone, their source kept empty for the next trip. */
function ClosingTrip() {
  const [walks, setWalks] = useState<GoHereWalkEnds | null>(WALKS);
  return (
    <>
      <OnAMap walks={walks} streetWalks={{}} />
      <button type="button" className="p-2" onClick={() => setWalks(null)}>
        Close the trip
      </button>
    </>
  );
}

export const TripClosed: Story = {
  render: () => <ClosingTrip />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(new Set(drawnWalks())).toEqual(new Set(['to-board', 'from-stop'])));
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Close the trip' }));
    await waitFor(() => expect(drawnWalks()).toEqual([]));
  },
};
