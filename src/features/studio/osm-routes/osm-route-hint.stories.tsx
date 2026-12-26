import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { OsmRouteHint } from './osm-route-hint';
import type { OsmRoute } from './osm-route-schema';

const CAROUSEL: OsmRoute = {
  id: 10183711,
  kind: 'bus',
  ref: '1',
  name: 'Route 1: EDSA Carousel',
  from: 'Monumento',
  to: 'PITX',
  network: 'LTFRB National Capital Region',
  operator: 'Mega Manila Consortium Corporation',
  version: 133,
  lastEdit: '2026-07-30',
  extractAt: '2026-11-23T21:21:17Z',
  attribution: '© OpenStreetMap contributors',
  isClipped: false,
  provenance: {},
  line: [
    [120.9864, 14.6571],
    [120.9912, 14.5109],
  ],
  gaps: [{ after: 0, metres: 32 }],
  stops: [],
};

const meta = {
  title: 'Features/Studio/OsmRouteHint',
  component: OsmRouteHint,
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-raised p-5">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: {
    route: CAROUSEL,
    ends: {
      start: 'Monumento',
      end: 'PITX',
      startNote: 'Likely start, from the OSM route. You choose A on the points list.',
    },
    spots: [
      { kind: 'gap', at: [120.9908, 14.5121], metres: 32 },
      { kind: 'stray', at: [121.0435, 14.6372], metres: 64 },
    ],
    onLookAt: fn(),
    onForget: fn(),
  },
} satisfies Meta<typeof OsmRouteHint>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A gap and a stray stretch, in the order the line passes them, each numbered in an amber dot as on
 * the map; each takes the camera there.
 */
export const PlacesToCheck: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('list', { name: 'Places to check · 2' })).toBeVisible();
    const list = canvas.getByRole('list', { name: 'Places to check · 2' });
    const rows = within(list).getAllByRole('listitem');
    await expect(rows.map((row) => row.textContent?.at(0))).toEqual(['1', '2']);
    await userEvent.click(canvas.getByRole('button', { name: /strays up to 64 m/ }));
    await expect(args.onLookAt).toHaveBeenCalledWith([121.0435, 14.6372]);
  },
};

/** Folded by its heading, with only the route's name left. */
export const Folded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole('button', { name: 'From an OSM route', expanded: true });
    await userEvent.click(heading);
    await expect(heading).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.getByText('Route 1: EDSA Carousel')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Not from OSM', hidden: true }),
    ).not.toBeVisible();
  },
};

/** The drawn line follows OSM's all the way. */
export const NothingToCheck: Story = {
  args: { spots: [] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Nothing to check against OSM’s line yet.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Not from OSM' }));
    await expect(args.onForget).toHaveBeenCalled();
  },
};

/** The legend for the drawing's A and B while they are only likely. */
export const EndsLegend: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/From OSM’s first and last stop/)).toBeVisible();
    const legend = within(canvas.getByRole('list', { name: 'Likely ends' }));
    const ends = legend.getAllByRole('listitem').map((end) => end.textContent);
    await expect(ends).toEqual(['AMonumento Likely start', 'BPITX Likely end']);
  },
};

/** A relation with no stops and no From or To: the ends are said as not named. */
export const EndsNotNamed: Story = {
  args: { ends: { start: '', end: '', startNote: '' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('Not named')).toHaveLength(2);
  },
};

/** A drawing into a route's empty slot: A and B are the route's own ends. */
export const KnownEnds: Story = {
  args: { ends: { start: 'Monumento Terminal', end: 'PITX', startNote: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/Likely/)).toBeNull();
    await expect(canvas.queryByText(/You choose the real ones/)).toBeNull();
    await expect(canvas.getByText('Monumento Terminal')).toBeVisible();
  },
};
