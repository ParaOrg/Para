import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef } from 'react';
import { expect, waitFor } from 'storybook/test';

import { showEntryPoints } from './entry-point-layer';
import { ENTRY_POINTS } from './entry-point-zoom';
import type { Direction } from '../model/direction-schema';
import type { EntryPoint } from '../model/hotspot-schema';
import type { Hotspot } from '../model/hotspots';

import 'maplibre-gl/dist/maplibre-gl.css';

// The map's worker, as map-view sets it: without it MapLibre 6 parses no GeoJSON, and draws nothing.
setWorkerUrl(maplibreWorkerUrl);

/** A sample station: only its line and its entrances are drawn. */
const station = (line: string, entryPoints: EntryPoint[]): Hotspot => ({
  id: line,
  name: `${line} Sample Station`,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.05, 14.65] },
  area: null,
  note: null,
  createdAt: '2026-12-23T00:00:00Z',
  line,
  entryPoints,
});

/** Sample entrances only: one for each way of three lines, and the ferry's. */
const STATIONS: readonly Hotspot[] = [
  station('LRT-1', [
    { bound: 'Northbound', at: [121.0508, 14.6507] },
    { bound: 'Southbound', at: [121.0492, 14.6507] },
  ]),
  station('LRT-2', [
    { bound: 'Eastbound', at: [121.0492, 14.6502] },
    { bound: 'Westbound', at: [121.0508, 14.6502] },
  ]),
  station('MRT-3', [
    { bound: 'Northbound', at: [121.0508, 14.6497] },
    { bound: 'Southbound', at: [121.0492, 14.6497] },
    { bound: 'Both', at: [121.05, 14.6497] },
  ]),
  station('PRFS', [{ bound: 'Both', at: [121.05, 14.6492] }]),
];

/** A sample MRT-3 trip, by its ends: North Avenue to Taft Avenue is Southbound. */
const MRT3_TRIP: Direction = {
  id: 'sample-trip',
  routeId: 'sample-route',
  name: 'North Avenue → Taft Avenue',
  originTerminal: null,
  destinationTerminal: null,
  shape: null,
  reversed: false,
  confidence: 'drawn',
  route: {
    id: 'sample-route',
    signboard: null,
    longName: null,
    mode: 'mrt',
    fareNote: null,
    headHotspotId: null,
    tailHotspotId: null,
    via: null,
    name: 'North Avenue – Taft Avenue',
    routeCode: 'MRT-3',
  },
};

declare global {
  interface Window {
    /** The story's map, for its play to ask what it drew. */
    __storyMap?: MapLibreMap;
  }
}

interface OnAnEmptyMapProps {
  zoom: number;
  trip: Direction | null;
}

/**
 * The entrances on a real map with an empty inline style, so the story fetches no tiles;
 * `window.__storyMap` lets the play ask the map what it drew.
 */
function OnAnEmptyMap({ zoom, trip }: OnAnEmptyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    let isGone = false;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      center: [121.05, 14.65],
      zoom,
      attributionControl: false,
      validateStyle: false,
    });
    map.once('load', () => void showEntryPoints(map, STATIONS, trip, () => !isGone));
    window.__storyMap = map;
    return () => {
      isGone = true;
      map.remove();
    };
  }, [zoom, trip]);
  return <div ref={containerRef} className="h-[400px] w-full" />;
}

const meta = {
  title: 'Features/Routes/EntryPointLayer',
  component: OnAnEmptyMap,
  decorators: [
    (Story) => (
      <div className="w-[390px] bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { zoom: 17, trip: null },
} satisfies Meta<typeof OnAnEmptyMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The signs the map drew, as "MRT-3 Both"; null while it has no layer of them. */
const drawn = (): string[] | null => {
  const map = window.__storyMap;
  if (!map?.getLayer(ENTRY_POINTS.icon)) return null;
  const signs = map.queryRenderedFeatures({ layers: [ENTRY_POINTS.icon] });
  return signs.map((sign) => `${sign.properties.line} ${sign.properties.way}`).sort();
};

/** No trip open, at street zoom: every station's entrances, at the usual size. */
export const StreetZoom: Story = {
  play: async () => {
    await waitFor(() => expect(drawn()).toHaveLength(8));
  },
};

/** Closest in: the largest signs. */
export const Closest: Story = {
  args: { zoom: 18 },
  play: async () => {
    await waitFor(() => expect(drawn()?.length).toBeGreaterThan(0));
  },
};

/** An MRT-3 trip Southbound, a little further out: its way's and both's alone, the smallest signs. */
export const BesideATrip: Story = {
  args: { zoom: 15.5, trip: MRT3_TRIP },
  play: async () => {
    await waitFor(() => expect(drawn()).toEqual(['MRT-3 Both', 'MRT-3 Southbound']));
  },
};

/** No trip open, further out than street zoom: none drawn. */
export const FurtherOut: Story = {
  args: { zoom: 15.5 },
  play: async () => {
    await waitFor(() => expect(drawn()).toEqual([]));
  },
};
