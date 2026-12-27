import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { GoHereWayMap } from './go-here-way-map';
import type { GoHereWay } from '../cards/go-here-steps';
import { EIGHT_WAYS } from '../cards/go-here-story-data';
import { STORY_FROM, STORY_PLACE } from '../cards/go-here-story-page';
import { oneRideOptions, type OneRideOption } from '../model/one-ride-options';

import 'maplibre-gl/dist/maplibre-gl.css';

// A story's map has no MapView to say where MapLibre's worker is (map-view.tsx).
setWorkerUrl(maplibreWorkerUrl);

const [JEEP] = oneRideOptions(STORY_FROM, STORY_PLACE.at, EIGHT_WAYS.index).options;

const at = (hotspot: OneRideOption['boardAt'], coordinates: [number, number]) => ({
  ...hotspot,
  point: { type: 'Point' as const, coordinates },
});

/** Frame 11's four places near Cubao, the ride from the north-west to the south-east. */
const WAY: GoHereWay = {
  option: {
    ...JEEP,
    boardAt: at(JEEP.boardAt, [121.0502, 14.6198]),
    getOffAt: at(JEEP.getOffAt, [121.0583, 14.6125]),
  },
  picks: { startId: JEEP.boardAt.id, pickedId: JEEP.getOffAt.id, endPicked: null },
  title: 'Jeep · Cubao to Divisoria',
  start: [121.0478, 14.6232],
  end: [121.0601, 14.6106],
  endName: STORY_PLACE.name,
};

interface OnAMapProps {
  way: GoHereWay;
  onMarked: (way: GoHereWay) => void;
  onStreetWalk: ComponentProps<typeof GoHereWayMap>['onStreetWalk'];
}

/** The trip's marks on a real map with an empty inline style, so the story fetches no tiles. */
function OnAMap({ way, onMarked, onStreetWalk }: OnAMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const created = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      bounds: [
        [121.0478, 14.6106],
        [121.0601, 14.6232],
      ],
      fitBoundsOptions: { padding: 48 },
      attributionControl: false,
    });
    created.once('load', () => setMap(created));
    return () => created.remove();
  }, []);
  return (
    <div ref={containerRef} data-testid="marks-map" className="h-[420px] w-full">
      {map && (
        <GoHereWayMap
          map={map}
          way={way}
          onMarked={onMarked}
          streetWalks={{}}
          onStreetWalk={onStreetWalk}
        />
      )}
    </div>
  );
}

/**
 * What a Go here trip marks on the map (Figma frame 11, 5392:3705): S, the two hintuans with what
 * is done at each, and E. The walks between them are GoHereWalks' own stories: here no route is
 * drawn, which they wait for.
 */
const meta = {
  title: 'Features/Routes/GoHereWayMap',
  component: OnAMap,
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { way: WAY, onMarked: fn(), onStreetWalk: fn() },
} satisfies Meta<typeof OnAMap>;

const MARK = '[data-testid="go-here-mark"]';
/** How many marks the map had each time the page heard of them. */
const marksWhenHeard: number[] = [];

export default meta;
type Story = StoryObj<typeof meta>;

/** Each tag beside its H, both within the map. */
const tagsInside = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const map = canvas.getByTestId('marks-map').getBoundingClientRect();
  await waitFor(() => expect(canvas.getAllByTestId('go-here-mark')).toHaveLength(4));
  const board = canvas.getByText(/^Board: /).getBoundingClientRect();
  const getOff = canvas.getByText(/^Get off: /).getBoundingClientRect();
  for (const tag of [board, getOff]) {
    await expect(tag.left).toBeGreaterThanOrEqual(map.left);
    await expect(tag.right).toBeLessThanOrEqual(map.right);
  }
  return { board, getOff };
};

/**
 * Boarded in the west: its tag to the right, the other to the left, as the frame draws them. The
 * page hears of the marks only once they are there: its own pin of the place goes then.
 */
export const Eastward: Story = {
  args: {
    onMarked: fn(() => marksWhenHeard.push(document.querySelectorAll(MARK).length)),
  },
  play: async ({ args, canvasElement }) => {
    await tagsInside(canvasElement);
    await expect(args.onMarked).toHaveBeenCalledWith(WAY);
    await expect(marksWhenHeard.at(-1)).toBe(4);
    await expect(within(canvasElement).getByText('Board: Aurora Blvd – Cubao')).toBeVisible();
  },
};

/** Boarded in the east: the tags turned about, still towards each other. */
export const Westward: Story = {
  args: {
    way: {
      ...WAY,
      option: { ...WAY.option, boardAt: WAY.option.getOffAt, getOffAt: WAY.option.boardAt },
      start: WAY.end,
      end: WAY.start,
    },
  },
  play: async ({ canvasElement }) => {
    await tagsInside(canvasElement);
  },
};

/** A way between these four places, in the frame the story's map fits. */
const between = (
  start: [number, number],
  board: [number, number],
  getOff: [number, number],
  end: [number, number],
): GoHereWay => ({
  ...WAY,
  option: {
    ...WAY.option,
    boardAt: at(WAY.option.boardAt, board),
    getOffAt: at(WAY.option.getOffAt, getOff),
  },
  start,
  end,
});

/** Both hintuans by the west edge, the place far to the east: both tags go east. */
export const BothInTheWest: Story = {
  args: {
    way: between([121.0478, 14.6232], [121.0486, 14.6205], [121.048, 14.614], [121.0601, 14.6106]),
  },
  play: async ({ canvasElement }) => {
    await tagsInside(canvasElement);
  },
};

/** A ride due east, on one level: the frame has no such ride, and long names meet in the middle. */
export const LevelRide: Story = {
  args: {
    way: between([121.0478, 14.6232], [121.049, 14.617], [121.059, 14.617], [121.0601, 14.6106]),
  },
  play: async ({ canvasElement }) => {
    await tagsInside(canvasElement);
  },
};

/** Boarded at a terminal: T, as on its card. */
export const FromATerminal: Story = {
  args: {
    way: {
      ...WAY,
      option: {
        ...WAY.option,
        boardAt: { ...WAY.option.boardAt, name: 'Araneta City Terminal', kind: 'terminal' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const marks = await within(canvasElement).findAllByTestId('go-here-mark');
    const [, terminal, hintuan] = marks.map((mark) => mark.querySelector('svg')?.innerHTML);
    await expect(terminal).toBeTruthy();
    await expect(terminal).not.toBe(hintuan);
  },
};

/** A long name is cut with "…": the card's step says it whole. */
export const LongName: Story = {
  args: {
    way: {
      ...WAY,
      option: {
        ...WAY.option,
        boardAt: {
          ...WAY.option.boardAt,
          name: 'Polytechnic University of the Philippines Sta. Mesa Gate 2',
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tagsInside(canvasElement);
  },
};
