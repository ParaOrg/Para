import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NearRouteCard } from './near-route-card';
import { direction, hintuan } from './nearby-routes-story-data';
import type { Direction } from '../model/routes';
import type { NearRoute, NearWay } from '../model/routes-nearby';

type Mode = Direction['route']['mode'];

interface WayOptions {
  board?: string;
  /** Flagged down on the road, far from any place. */
  isOnRoad?: boolean;
  metres?: number;
  rideKm?: number;
  mode?: Mode;
  route?: Partial<Direction['route']>;
}

/** One way to `to`, as routesNearby hands it over. Sample data, not the map. */
function way(from: string, to: string, options: WayOptions = {}): NearWay<Direction> {
  const {
    board = 'Philcoa',
    isOnRoad = false,
    metres = 50,
    rideKm = 13,
    mode = 'jeepney',
  } = options;
  const drawn = direction(`${from}-${to}`, from, to, mode);
  const place = hintuan(board, board);
  return {
    direction: {
      ...drawn,
      name: options.route?.isLoop ? from : drawn.name, // A loop is called by its route's name.
      route: { ...drawn.route, ...options.route },
    },
    board: place,
    place: isOnRoad ? null : place,
    distanceM: metres,
    rideM: rideKm * 1000 - 500,
  };
}

const route = (...ways: NearRoute<Direction>['ways']): NearRoute<Direction> => ({
  routeId: 'route',
  ways,
});

const PIER_AND_DAHLIA = route(
  way('Dahlia', 'Pier 15'),
  way('Pier 15', 'Dahlia', { metres: 140, rideKm: 9 }),
);

const meta = {
  title: 'Features/Routes/NearRouteCard',
  component: NearRouteCard,
  decorators: [
    (Story) => (
      <div className="w-97.5">
        <Story />
      </div>
    ),
  ],
  args: { route: PIER_AND_DAHLIA, isFromMiddle: false, onWay: fn() },
} satisfies Meta<typeof NearRouteCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Both ways boarded at one place: its distance once, on top, and each way's fare. */
export const OnePlace: Story = {
  args: {
    route: route(
      way('SM Fairview', 'Bagong Silang Kanan 5', { board: 'Zabarte, Almar, Kai Mall', rideKm: 5 }),
      way('Bagong Silang Kanan 5', 'SM Fairview', { board: 'Zabarte, Almar, Kai Mall', rideKm: 6 }),
    ),
  },
};

/** Two sides of the road: each way says its own distance, and opens its own trip. */
export const TwoPlaces: Story = {
  play: async ({ args, canvasElement }) => {
    const [, dahlia] = within(canvasElement).getAllByRole('button');
    await expect(dahlia).toHaveTextContent('140 m');
    await userEvent.click(dahlia);
    await expect(args.onWay).toHaveBeenCalledWith(PIER_AND_DAHLIA.ways[1], 'jeep');
  },
};

/** Two places by two names: the farther way says where to board. A bus has no fare rule yet. */
export const TwoNames: Story = {
  args: {
    route: route(
      way('S. Palay', 'PITX', { mode: 'bus' }),
      way('PITX', 'S. Palay', { mode: 'bus', board: 'Philcoa Uncle Johns', metres: 140 }),
    ),
  },
};

/** The other way is not drawn, or not caught near. */
export const OneWay: Story = {
  args: { route: route(way('Philcoa', 'Bagong Silang Kanan 5', { metres: 140, rideKm: 20 })) },
};

/** A loop has no direction: it goes around. */
export const Ikot: Story = {
  args: {
    route: route(
      way('UP - Ikot', 'UP - Ikot', {
        board: 'UP Econ',
        metres: 60,
        rideKm: 6,
        route: { isLoop: true, name: 'UP - Ikot', headHotspotId: null, tailHotspotId: null },
      }),
    ),
  },
};

/** Long names wrap and are never cut, on the narrowest phone too. */
export const LongNames: Story = {
  args: {
    route: route(
      way('Cubao', 'Quezon City Hall NHA Interchange', {
        board: 'Parañaque Integrated Terminal Exchange (PITx)',
        metres: 120,
        mode: 'bus',
      }),
      way('QC Hall', 'LRT-2 Araneta Center - Cubao Station', {
        board: 'Parañaque Integrated Terminal Exchange (PITx)',
        metres: 380,
        mode: 'bus',
      }),
    ),
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
};

/** A light card, its words dark. */
export const UvExpress: Story = {
  args: {
    route: route(
      way('Malaria', 'Buendia', { board: 'SM Fairview', metres: 90, mode: 'uv_express' }),
      way('Buendia', 'Malaria', { board: 'SM Fairview', metres: 90, mode: 'uv_express' }),
    ),
  },
};

/** Location off, or the map moved: measured from the middle of the map in sight. */
export const FromTheMiddle: Story = { args: { isFromMiddle: true } };

/** Flagged down on the road, far from any place: no place is named. */
export const OnTheRoad: Story = {
  args: {
    route: route(
      way('Dahlia', 'Pier 15', { isOnRoad: true, metres: 90 }),
      way('Pier 15', 'Dahlia', { isOnRoad: true, metres: 90 }),
    ),
  },
};

const LRT_2 = { mode: 'lrt', route: { routeCode: 'LRT-2' }, metres: 300 } satisfies WayOptions;

/** A train: its line, the station's code, and each way's bound. */
export const Train: Story = {
  args: {
    route: route(
      way('Recto', 'Antipolo', { ...LRT_2, board: 'Araneta Center - Cubao' }),
      way('Antipolo', 'Recto', { ...LRT_2, board: 'Araneta Center - Cubao' }),
    ),
  },
};
