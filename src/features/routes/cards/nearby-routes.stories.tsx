import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NearbyRoutes } from './nearby-routes';
import type { Hotspot } from '../model/hotspots';
import type { Direction } from '../model/routes';
import type { NearbyPlace } from '../model/routes-nearby';

/** Sample data only, shaped like the published map: a few routes along Commonwealth. Not the real map. */
function direction(
  id: string,
  from: string,
  to: string,
  mode: Direction['route']['mode'],
): Direction {
  return {
    id,
    routeId: `r-${id}`,
    name: `${from} → ${to}`,
    originTerminal: null,
    destinationTerminal: null,
    shape: {
      type: 'LineString',
      coordinates: [
        [121.08, 14.69],
        [121.08, 14.72],
      ],
    },
    reversed: false,
    confidence: 'drawn',
    route: {
      id: `r-${id}`,
      signboard: null,
      longName: null,
      mode,
      fareNote: null,
      headHotspotId: `${id}-head`,
      tailHotspotId: `${id}-tail`,
      via: null,
      name: `${from} – ${to}`,
    },
  };
}

/** A hintuan by its ground name, at a sample point. */
function hintuan(id: string, name: string): Hotspot {
  return {
    id,
    name,
    informal: null,
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: [121.08, 14.7] },
    area: null,
    note: null,
    createdAt: '2026-12-01T00:00:00Z',
  };
}

const lagro: NearbyPlace<Direction> = {
  hotspot: hintuan('lagro-1', 'Lagro Hintuan 1'),
  distanceM: 140,
  directions: [
    direction('tala-sm', 'Tala', 'SM Fairview', 'jeepney'),
    direction('tala-nova', 'Tala', 'Novaliches', 'jeepney'),
  ],
};
const ever: NearbyPlace<Direction> = {
  hotspot: hintuan('ever', 'Ever Gotesco Commonwealth'),
  distanceM: 330,
  directions: [direction('fv-quiapo', 'SM Fairview', 'Quiapo', 'bus')],
};
const litex: NearbyPlace<Direction> = {
  hotspot: hintuan('litex', 'Litex Market'),
  distanceM: 1180,
  directions: [direction('litex-cubao', 'Litex', 'Cubao', 'uv_express')],
};

const meta = {
  title: 'Features/Routes/NearbyRoutes',
  component: NearbyRoutes,
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
  args: {
    title: 'Near you',
    state: { kind: 'routes', nearby: { places: [lagro, ever], isWidened: false } },
    onRoute: fn(),
  },
} satisfies Meta<typeof NearbyRoutes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Location on, the camera on the commuter: the places to board within 400 m, nearest first. */
export const NearYou: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Near you' })).toBeVisible();
    await expect(canvas.getByText('2 min walk · 140 m')).toBeVisible();
    const firstRow = canvas.getAllByTestId('near-item')[0];
    await userEvent.click(firstRow);
    await expect(args.onRoute).toHaveBeenCalledWith(
      expect.objectContaining({ id: firstRow.dataset.direction }),
      expect.any(String),
    );
  },
};

/** The map moved: the routes round the centre circle. */
export const AroundHere: Story = { args: { title: 'Around here' } };

/** Nothing within 400 m: the nearest places to board instead, further than a short walk. */
export const NearestFurtherOut: Story = {
  args: {
    title: 'Around here',
    state: { kind: 'routes', nearby: { places: [litex], isWidened: true } },
  },
};

/** No place to board within 2 km. */
export const NothingNearby: Story = {
  args: {
    title: 'Around here',
    state: { kind: 'routes', nearby: { places: [], isWidened: true } },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No Para routes near here yet.')).toBeVisible();
  },
};

/** The map further out than zoom 12.5 (NEARBY_MIN_ZOOM): no circle, and the sheet asks to zoom in. */
export const ZoomIn: Story = {
  args: { title: 'Around here', state: { kind: 'zoom-in' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Zoom in to see routes here.')).toBeVisible();
  },
};

/** A busy corner: more places than fit, so they scroll under the title. */
export const ManyPlaces: Story = {
  args: {
    state: {
      kind: 'routes',
      nearby: {
        places: [lagro, ever, { ...lagro, hotspot: hintuan('lagro-2', 'Lagro Hintuan 2') }],
        isWidened: false,
      },
    },
  },
};

/** A long place name: it ends in an ellipsis and the walk stays whole; the section is still named in full. */
export const LongPlaceName: Story = {
  args: {
    state: {
      kind: 'routes',
      nearby: {
        places: [
          {
            ...ever,
            hotspot: hintuan(
              'qc-hall',
              'Quezon City Hall Elliptical Road Northbound Loading and Unloading Bay',
            ),
          },
        ],
        isWidened: false,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = 'Quezon City Hall Elliptical Road Northbound Loading and Unloading Bay';
    await expect(canvas.getByRole('region', { name: new RegExp(name) })).toBeVisible();
    await expect(canvas.getByText('4 min walk · 330 m')).toBeVisible();
  },
};
