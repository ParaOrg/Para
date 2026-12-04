import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, spyOn, userEvent, waitFor, within } from 'storybook/test';

import { createQueryClient } from '@/shared/lib/query-client';

import type { DrawnState } from './osm-in-para';
import { OsmRouteDrawer } from './osm-route-drawer';
import { osmRouteKeys } from './osm-route-keys';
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

const ROUTE: OsmRoute = {
  ...SUMMARY,
  extractAt: '2026-11-23T21:21:17Z',
  attribution: '© OpenStreetMap contributors',
  isClipped: false,
  provenance: {},
  line: LINE,
  gaps: [
    { after: 3, metres: 82 },
    { after: 7, metres: 140 },
  ],
  stops: [0, 2, 4, 5, 8, 9].map((at, n) => ({
    role: 'stop',
    point: LINE[at] ?? [121.03, 14.77],
    name:
      ['Bagong Silang Ph. 5', 'Zabarte', 'Quirino', 'Regalado', 'Mindanao', 'SM Fairview'][n] ?? '',
  })),
};

/** The links read, this route drawn as none. */
const NOT_DRAWN: DrawnState = { status: 'ready', drawn: new Map() };

/** The route's file in the cache, or none for a story that reads it from the network. */
const withRoute =
  (route: OsmRoute | null) =>
  (Story: () => React.JSX.Element): React.JSX.Element => {
    const client = createQueryClient();
    client.setQueryDefaults(osmRouteKeys.all, { staleTime: Infinity, retry: false });
    if (route) client.setQueryData(osmRouteKeys.route(route.id), route);
    return (
      <QueryClientProvider client={client}>
        <div className="relative h-240 bg-bg-fill-secondary font-sn-pro">
          <Story />
        </div>
      </QueryClientProvider>
    );
  };

const meta = {
  title: 'Features/Studio/OsmRouteDrawer',
  component: OsmRouteDrawer,
  decorators: [withRoute(ROUTE)],
  parameters: { layout: 'fullscreen' },
  args: {
    summary: SUMMARY,
    drawnState: NOT_DRAWN,
    extractAt: '2026-11-23T21:21:17Z',
    onClose: fn(),
  },
} satisfies Meta<typeof OsmRouteDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its sketch, needs-work pill, actions and facts; Escape closes it. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const drawer = canvas.getByRole('complementary', { name: 'Bagong Silang – SM Fairview' });
    // The focus moves in from an effect, which can run just after the play begins.
    await waitFor(() => expect(drawer).toHaveFocus());
    await expect(canvas.getByText('Needs work · 2 gaps')).toBeVisible();
    await expect(canvas.getByText('2 — 82 m and 140 m')).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Open in OSM' })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/relation/14820931',
    );
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** The route's file on its way: the sketch's box waits, the facts from the index show. */
export const Loading: Story = {
  decorators: [withRoute(null)],
  beforeEach: () => {
    const never = new Promise<Response>((resolve) => void resolve);
    spyOn(globalThis, 'fetch').mockReturnValue(never);
  },
};

/** The route's file did not load: said in the sketch's place, with Try again. */
export const Failed: Story = {
  decorators: [withRoute(null)],
  beforeEach: () => {
    spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 503 }));
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Couldn’t read this route’s line',
    );
  },
};

/** No stops, clipped, and long words everywhere. */
export const LongContent: Story = {
  args: {
    summary: {
      ...SUMMARY,
      name: 'Bagong Silang Phase 5 – SM City Fairview via Quirino Highway, Commonwealth Avenue and Regalado',
      from: 'Bagong Silang Phase 5, Caloocan City North',
      to: 'SM City Fairview Terminal, Quezon City',
      network: 'LTFRB National Capital Region Modernized Jeepney Network',
      operator: 'Bagong Silang–Fairview Transport Service Cooperative',
      stopCount: 0,
      isClipped: true,
    },
  },
};

/** A route that needs no work, has no ref and no name: no pill, no badge, "Relation …". */
export const Plain: Story = {
  args: {
    summary: { ...SUMMARY, ref: '', name: '', gapCount: 0, stopCount: 6, isClipped: false },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Relation 14820931' })).toBeVisible();
    await expect(canvas.queryByText(/Needs work/)).toBeNull();
  },
};

/** Copy link, copied: the button says so, and so does a status for a screen reader. */
export const LinkCopied: Story = {
  beforeEach: () => {
    spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Copy link' }));
    await expect(await canvas.findByRole('button', { name: 'Link copied' })).toBeVisible();
  },
};

/** Copy link refused (no permission, or no clipboard on an insecure page). */
export const CopyFailed: Story = {
  beforeEach: () => {
    spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Copy link' }));
    await expect(
      await canvas.findByRole('button', { name: 'Couldn’t copy the link' }),
    ).toBeVisible();
  },
};

/** Drawn in Para, twice (one route each way): the badge, and each route named. */
export const InPara: Story = {
  args: {
    drawnState: {
      status: 'ready',
      drawn: new Map([
        [
          SUMMARY.id,
          [
            { routeId: 'a', name: 'Bagong Silang – SM Fairview' },
            { routeId: 'b', name: 'SM Fairview – Bagong Silang via Quirino Hwy' },
          ],
        ],
      ]),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The badge's words and the details row's term.
    await expect(canvas.getAllByText('In Para')).toHaveLength(2);
    await expect(canvas.getByText('Drawn as Bagong Silang – SM Fairview')).toBeVisible();
  },
};

/** Not in Para: the grey badge and "Not yet drawn". */
export const NotInPara: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not in Para')).toBeVisible();
    await expect(canvas.getByText('Not yet drawn')).toBeVisible();
  },
};

/** The links still being read: no badge yet, the row says it is checking. */
export const InParaChecking: Story = {
  args: { drawnState: { status: 'loading' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Checking…')).toBeVisible();
  },
};

/** The links could not be read: no badge, the row says so. */
export const InParaFailed: Story = {
  args: { drawnState: { status: 'error', onRetry: fn() } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Couldn’t check')).toBeVisible();
  },
};
