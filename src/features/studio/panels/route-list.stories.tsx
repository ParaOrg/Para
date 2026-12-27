import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { HEAD_FIRST } from '@/features/routes/model/departures';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { NO_PICKS, type ModePicks } from '@/features/routes/model/mode-filter';
import type { DirectionRow } from '@/features/routes/model/routes';

import { RouteList } from './route-list';

type Mode = NonNullable<DirectionRow['route']['mode']>;

const direction = (id: string, from: string, to: string, mode: Mode): DirectionRow => ({
  id,
  routeId: `r-${id}`,
  name: `${from} → ${to}`,
  originTerminal: null,
  destinationTerminal: null,
  shape: {
    type: 'LineString',
    coordinates: [
      [121.0, 14.7],
      [121.06, 14.71],
    ],
  },
  reversed: false,
  confidence: 'drawn',
  updatedAt: '2026-09-12T00:00:00Z',
  route: {
    id: `r-${id}`,
    signboard: null,
    routeCode: null,
    shortName: null,
    longName: null,
    mode,
    fareNote: null,
    fareAsOf: null,
    headHotspotId: null,
    tailHotspotId: null,
    via: null,
    name: `${from} – ${to}`,
  },
});

const ROUTES = [
  direction('a', 'Cubao', 'Marikina', 'jeepney'),
  direction('b', 'Aurora Boulevard', 'Terminal ng Kalayaan', 'jeepney'),
  direction('c', 'Cubao', 'Antipolo', 'uv_express'),
  direction('d', 'Liwasan', 'Tagumpay', 'jeepney'),
  direction('e', 'Quiapo', 'Cainta', 'bus'),
  direction('f', 'Socorro', 'Marilag', 'jeepney'),
  direction('g', 'Kamias', 'Cogeo', 'uv_express'),
  direction('h', 'Tala', 'Philcoa', 'jeepney'),
];

const HOTSPOT: HotspotRow = {
  id: 'h1',
  name: 'Liwasan gate',
  informal: null,
  aliases: [],
  area: null,
  createdAt: '2026-09-12T00:00:00Z',
  kind: 'hintuan',
  note: null,
  point: { type: 'Point', coordinates: [121, 14.7] },
};

const SAVED: ComponentProps<typeof RouteList>['saved'] = {
  candidates: ROUTES,
  back: false,
  way: HEAD_FIRST,
  listing: 'every-line',
  modePicks: NO_PICKS,
  highlightCard: fn(),
  loading: false,
  error: null,
  reload: fn(async () => undefined),
};

/** The list as the map holds it: a chip pressed narrows it. */
function LiveList(props: ComponentProps<typeof RouteList>) {
  const [modePicks, setModePicks] = useState<ModePicks>(props.saved.modePicks);
  return (
    <RouteList
      {...props}
      saved={{ ...props.saved, modePicks }}
      onPicks={(picks) => {
        setModePicks(picks);
        props.onPicks(picks);
      }}
    />
  );
}

const meta = {
  title: 'Features/Studio/RouteList',
  component: RouteList,
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <div data-map-box className="@container relative h-screen bg-para-surface-page">
      <LiveList {...args} />
    </div>
  ),
  args: {
    saved: SAVED,
    hotspots: { candidates: [], hotspots: [], hotspotsAlong: () => [] },
    onFlip: fn(),
    onPicks: fn(),
    onRoute: fn(),
    onHotspot: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof RouteList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Eight routes on a road: six, then the rest; chips narrow it; a row opens its route. */
export const OnARoad: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: '8 routes on this road' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Show 2 more' }));
    await expect(canvas.getAllByTestId('chooser-item')).toHaveLength(8);
    const chips = within(canvas.getByRole('group', { name: 'Vehicles' }));
    await userEvent.click(chips.getByRole('button', { name: /^UV/ }));
    await expect(canvas.getAllByTestId('chooser-item')).toHaveLength(2);
    await expect(chips.getByRole('button', { name: /^UV/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(canvas.getByRole('button', { name: /Cubao to Antipolo/ }));
    await expect(args.onRoute).toHaveBeenCalledWith(ROUTES[2]);
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** At a phone's width: a sheet at the foot. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** A hotspot under the tap too: it comes first, with what kind of place it is. */
export const WithAHotspot: Story = {
  args: { hotspots: { candidates: [HOTSPOT], hotspots: [HOTSPOT], hotspotsAlong: () => [] } },
};

/** A vehicle picked that has no route this way round: said so, with the way out. */
export const NoneOfThisVehicle: Story = {
  args: { saved: { ...SAVED, candidates: ROUTES.slice(0, 2), modePicks: ['bus'] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No bus routes here')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Show all routes' }));
    await expect(canvas.getAllByTestId('chooser-item')).toHaveLength(2);
  },
};

/** The routes still being read. */
export const Loading: Story = {
  args: { saved: { ...SAVED, candidates: [], loading: true } },
};

/** They could not be read: why, and Try again. */
export const Failed: Story = {
  args: { saved: { ...SAVED, candidates: [], error: 'no signal' } },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }));
    await expect(args.saved.reload).toHaveBeenCalled();
  },
};
