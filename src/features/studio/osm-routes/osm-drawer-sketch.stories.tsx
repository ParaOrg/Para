import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { OsmDrawerSketch } from './osm-drawer-sketch';
import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';

/** A jeepney with two gaps, invented as the design's samples are. */
const SUMMARY: OsmRouteSummary = {
  id: 14820931,
  kind: 'jeepney',
  ref: 'T205',
  name: 'Bagong Silang – SM Fairview',
  from: 'Bagong Silang Phase 5',
  to: 'SM Fairview',
  network: 'LTFRB National Capital Region',
  operator: '',
  version: 14,
  lastEdit: '2026-11-28',
  gapCount: 2,
  stopCount: 6,
  isClipped: false,
  coarse: [],
};

const LINE: OsmRoute['line'] = [
  [121.03, 14.77],
  [121.036, 14.768],
  [121.041, 14.762],
  [121.046, 14.758],
  [121.05, 14.752],
  [121.058, 14.75],
  [121.064, 14.747],
  [121.07, 14.744],
  [121.074, 14.741],
  [121.08, 14.739],
];

const STOP_NAMES = [
  'Bagong Silang Ph. 5',
  'Zabarte',
  'Quirino',
  'Regalado',
  'Mindanao',
  'SM Fairview',
];

const ROUTE: OsmRoute = {
  ...SUMMARY,
  extractAt: '2026-11-23T21:21:17Z',
  attribution: '© OpenStreetMap contributors',
  provenance: {},
  line: LINE,
  gaps: [
    { after: 3, metres: 82 },
    { after: 7, metres: 140 },
  ],
  stops: [0, 2, 4, 5, 8, 9].map((at, n) => ({
    role: 'stop',
    point: LINE[at] ?? [121.03, 14.77],
    name: STOP_NAMES[n] ?? '',
  })),
};

const meta = {
  title: 'Features/Studio/OsmDrawerSketch',
  component: OsmDrawerSketch,
  decorators: [
    (Story) => (
      <div className="flex w-106 flex-col gap-4 bg-para-surface-default p-5 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { summary: SUMMARY, route: ROUTE, isError: false, onRetry: fn() },
} satisfies Meta<typeof OsmDrawerSketch>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The line with its gaps and stops; its ends named Start and End. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Start: Bagong Silang Ph. 5')).toBeVisible();
    await expect(canvas.getByText('End: SM Fairview')).toBeVisible();
    await expect(
      canvas.getByRole('img', { name: /Start: Bagong Silang Ph\. 5\. End: SM Fairview\./ }),
    ).toBeVisible();
  },
};

/** Long stop names: each is cut short beside its end, never over the box's edge. */
export const LongNames: Story = {
  args: {
    route: {
      ...ROUTE,
      stops: ROUTE.stops.map((stop, n) =>
        n === 0 || n === ROUTE.stops.length - 1
          ? { ...stop, name: `${stop.name} Terminal, Quezon City, Metro Manila` }
          : stop,
      ),
    },
  },
};

/** No named stops: the ends take the relation's from and to. */
export const NamesFromTheRelation: Story = {
  args: { route: { ...ROUTE, stops: ROUTE.stops.map((stop) => ({ ...stop, name: '' })) } },
};

/** A relation that nearly comes back on itself: its ends' rows stand apart, never over each other. */
export const EndsCloseTogether: Story = {
  args: {
    route: {
      ...ROUTE,
      line: [...LINE, [121.07, 14.765], [121.05, 14.772], [121.036, 14.7705]],
      stops: [
        ...ROUTE.stops.slice(0, -1),
        { role: 'stop', point: [121.036, 14.7705], name: 'Bagong Silang Ph. 5 Loop' },
      ],
    },
  },
};

/** The route's file on its way: the box waits, grey. */
export const Loading: Story = { args: { route: null } };

/** The route's file did not load: said in the sketch's place, with Try again. */
export const Failed: Story = { args: { route: null, isError: true } };
