import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MapFilter } from './map-filter';
import type { ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

/** A route's two directions on a sample line, of a mode. Sample data only, not the real map. */
function route(routeId: string, mode: Direction['route']['mode']): Direction[] {
  return [false, true].map((reversed) => ({
    id: `${routeId}-${reversed ? 'back' : 'out'}`,
    routeId,
    name: null,
    originTerminal: null,
    destinationTerminal: null,
    shape: {
      type: 'LineString',
      coordinates: [
        [121, 14.6],
        [121.01, 14.61],
      ],
    },
    reversed,
    confidence: 'drawn',
    route: {
      id: routeId,
      signboard: null,
      longName: null,
      mode,
      fareNote: null,
      headHotspotId: null,
      tailHotspotId: null,
      via: null,
      name: routeId,
    },
  }));
}

/** Three jeepney routes, two buses and a train line: six routes on the map. */
const DIRECTIONS: Direction[] = [
  ...route('jeep-1', 'jeepney'),
  ...route('jeep-2', 'jeepney'),
  ...route('jeep-3', 'jeepney'),
  ...route('bus-1', 'bus'),
  ...route('bus-2', 'bus'),
  ...route('lrt-1', 'lrt'),
];

interface KeepingProps {
  picks: ModePicks;
  onFilter: (picks: ModePicks) => void;
}

/** Keeps the picks as the public map does, so a story can be tapped through. */
function Keeping({ picks: startsOn, onFilter }: KeepingProps) {
  const [picks, setPicks] = useState(startsOn);
  return (
    <MapFilter
      directions={DIRECTIONS}
      picks={picks}
      onFilter={(next) => {
        onFilter(next);
        setPicks(next);
      }}
      tooltip="right"
    />
  );
}

/** The map's own filter over locate-me, on the map's grey, nothing open. */
const meta = {
  title: 'Features/Routes/MapFilter',
  component: Keeping,
  args: { picks: [], onFilter: fn() },
  decorators: [
    (Story) => (
      <div className="flex bg-bg-surface-secondary p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Keeping>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every route drawn: "Filter", no badge; its menu counts every route on the map, each once. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Filter' }));
    const menu = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Filter' }),
    );
    await expect(menu.getByText(/6 routes/)).toBeInTheDocument();
    await userEvent.click(menu.getByRole('switch', { name: 'Bus' }));
    await expect(args.onFilter).toHaveBeenLastCalledWith(['bus']);
    await expect(menu.getByText(/2 routes/)).toBeInTheDocument();
    await userEvent.click(menu.getByRole('button', { name: 'Close' }));
    await expect(canvas.getByRole('button', { name: 'Filter: Bus' })).toBeInTheDocument();
  },
};

/** Kinds picked: the count of modes on its badge, and its name says which. */
export const Filtered: Story = {
  args: { picks: ['jeep', 'train'] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Filter: Jeepney, Train' })).toBeVisible();
    await expect(canvas.getByText('2')).toBeVisible();
  },
};

/** No route on the map yet (the published map still on its way), or none of the kinds picked: "Show 0 routes". */
export const Empty: Story = {
  render: (args) => (
    <MapFilter directions={[]} picks={args.picks} onFilter={args.onFilter} tooltip="right" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Filter' }));
    const menu = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Filter' }),
    );
    await expect(menu.getByText(/0 routes/)).toBeInTheDocument();
  },
};

/** On a phone's map, 393 wide, over locate-me in the right-hand column, the explore cards under. */
export const OnPhone: Story = {
  decorators: [
    (Story) => (
      <div className="@container relative h-120 w-98.25 overflow-hidden bg-bg-surface-secondary">
        <div className="absolute inset-x-0 bottom-0 h-40 rounded-t-3xl bg-bg-surface" />
        <div className="absolute right-4 bottom-60 flex">
          <Story />
        </div>
        <div className="absolute right-4 bottom-44 size-12 rounded-full bg-bg-surface shadow-sm" />
      </div>
    ),
  ],
};
