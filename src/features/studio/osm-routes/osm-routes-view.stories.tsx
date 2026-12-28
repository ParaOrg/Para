import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { createQueryClient } from '@/shared/lib/query-client';
import { motionAtRest } from '@/shared/utils/motion-at-rest';

import type { DrawnState } from './osm-in-para';
import type { OsmRouteIndex, OsmRouteKind, OsmRouteSummary } from './osm-route-schema';
import { OsmRoutesView } from './osm-routes-view';
import { DEFAULT_QUERY, type OsmTableQuery } from './osm-table-query';

const KINDS: readonly OsmRouteKind[] = ['jeepney', 'jeepney', 'bus', 'uv', 'jeepney', 'rail'];
const PLACES = ['Cubao', 'Divisoria', 'Quiapo', 'SM Fairview', 'Novaliches', 'Ayala', 'Baclaran'];
const NETWORKS = ['LTFRB National Capital Region', 'PH:PUJ:Laguna', 'EDSA Carousel', ''];

/** A route of the index's shape; invented, as the design's samples are. */
function sampleRoute(n: number): OsmRouteSummary {
  const from = PLACES[n % PLACES.length] ?? '';
  const to = PLACES[(n + 3) % PLACES.length] ?? '';
  const day = String(28 - (n % 28)).padStart(2, '0');
  return {
    id: 14820000 + n,
    kind: KINDS[n % KINDS.length] ?? 'jeepney',
    ref: n % 5 === 0 ? '' : `T${200 + n}`,
    name: `${from} – ${to}`,
    from,
    to,
    network: NETWORKS[n % NETWORKS.length] ?? '',
    operator: '',
    version: 3 + (n % 40),
    lastEdit: `2026-${n % 2 === 0 ? '11' : '10'}-${day}`,
    gapCount: n % 7 === 0 ? 2 : 0,
    stopCount: n % 11 === 0 ? 0 : 12 + (n % 30),
    isClipped: n % 13 === 0,
    coarse: [],
  };
}

const index = (routes: OsmRouteSummary[]): OsmRouteIndex => ({
  attribution: '© OpenStreetMap contributors',
  extractAt: '2026-11-23T21:21:17Z',
  routes,
});

const INDEX = index(Array.from({ length: 120 }, (_, n) => sampleRoute(n)));

/** Every ninth route drawn in Para. */
const DRAWN: DrawnState = {
  status: 'ready',
  drawn: new Map(
    INDEX.routes
      .filter((_, n) => n % 9 === 0)
      .map((route) => [route.id, [{ routeId: `para-${route.id}`, name: route.name }]]),
  ),
};

/** The view with its query kept, so the filters, sort and pages work in the story. */
function StatefulView(props: ComponentProps<typeof OsmRoutesView>) {
  const [query, setQuery] = useState<OsmTableQuery>(props.query);
  return (
    <OsmRoutesView
      {...props}
      query={query}
      onChange={(next) => {
        props.onChange(next);
        setQuery(next);
      }}
      onReplace={(next) => {
        props.onReplace(next);
        setQuery(next);
      }}
      onCloseDrawer={() => {
        props.onCloseDrawer();
        setQuery({ ...query, routeId: null });
      }}
      onSearch={(search) => setQuery({ ...query, search, page: 1 })}
    />
  );
}

const meta = {
  title: 'Features/Studio/OsmRoutesView',
  component: OsmRoutesView,
  render: (args) => <StatefulView {...args} />,
  // A row opens its drawer, which reads the route's file: none here, so it says so.
  decorators: [
    (Story) => (
      <QueryClientProvider client={createQueryClient()}>
        <Story />
      </QueryClientProvider>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    indexState: { status: 'ready', index: INDEX },
    drawnState: DRAWN,
    query: DEFAULT_QUERY,
    today: '2026-12-01',
    onChange: fn(),
    onReplace: fn(),
    onCloseDrawer: fn(),
    onSearch: fn(),
  },
} satisfies Meta<typeof OsmRoutesView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first 50 of 120, newest edit first, with the counts on the tabs. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('1–50 of 120')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Next' }));
    await expect(canvas.getByText('51–100 of 120')).toBeVisible();
  },
};

/** The index on its way: grey rows, no counts yet. */
export const Loading: Story = {
  args: { indexState: { status: 'loading' } },
};

/** Filters that keep nothing: how many they hide, and Clear filters. */
export const Empty: Story = {
  args: {
    query: { ...DEFAULT_QUERY, mode: 'rail', needsWork: ['no-stops'], search: 'zzz' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No routes match these filters')).toBeVisible();
    // One beside the chips, and one in the table's place.
    const [, inPlace] = canvas.getAllByRole('button', { name: 'Clear filters' });
    if (!inPlace) throw new Error('No Clear filters in the table’s place');
    await userEvent.click(inPlace);
    await expect(canvas.queryByText('No routes match these filters')).toBeNull();
  },
};

/** The index did not load: said, with Try again. */
export const Failed: Story = {
  args: { indexState: { status: 'error', onRetry: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('Couldn’t load the OSM routes');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    if (args.indexState.status === 'error')
      await expect(args.indexState.onRetry).toHaveBeenCalled();
  },
};

/** Long names, networks and refs keep to their columns. */
export const LongContent: Story = {
  args: {
    indexState: {
      status: 'ready',
      index: index([
        {
          ...sampleRoute(1),
          ref: 'PUJ-2026-LONG',
          name: 'Bagong Silang Phase 5 – SM City Fairview via Quirino Highway, Commonwealth Avenue and Regalado',
          from: 'Bagong Silang Phase 5, Caloocan City North',
          to: 'SM City Fairview Terminal, Quezon City',
          network: 'LTFRB National Capital Region Modernized Jeepney Network',
          isClipped: true,
          gapCount: 12,
        },
        ...INDEX.routes.slice(0, 4),
      ]),
    },
  },
};

/** A phone: cards in the table's place, and the data's date in the credit. */
export const Phone: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };

/** Sorted by name, A to Z: the arrow points up beside Route. */
export const SortedAscending: Story = {
  args: { query: { ...DEFAULT_QUERY, sort: { key: 'name', direction: 'asc' } } },
};

/** The sort menu open on its four columns, the current one checked. */
export const SortMenuOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Sort: Last edited' }));
    await expect(canvas.getByRole('button', { name: 'Last edited', pressed: true })).toHaveFocus();
  },
};

/** A mode with no routes and no filter: said plainly, with nothing to clear. */
export const NoneOfThisKind: Story = {
  args: {
    indexState: {
      status: 'ready',
      index: index(INDEX.routes.filter((route) => route.kind !== 'rail')),
    },
    query: { ...DEFAULT_QUERY, mode: 'rail' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No OSM routes of this kind yet')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  },
};

/** A row's drawer open over the table's right side, its row marked; the table still works. */
export const DrawerOpen: Story = {
  args: { query: { ...DEFAULT_QUERY, routeId: 14820002 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('complementary', { name: 'Quiapo – Ayala' })).toBeVisible();
    await userEvent.click(
      within(canvas.getByRole('radiogroup', { name: 'Mode' })).getByText('Bus'),
    );
    await expect(canvas.getByRole('complementary', { name: 'Quiapo – Ayala' })).toBeVisible();
  },
};

/** Filtered to the routes in Para: each row's badge says so. */
export const InParaOnly: Story = {
  args: { query: { ...DEFAULT_QUERY, inPara: ['yes'] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('1–14 of 14')).toBeVisible();
    await expect(canvas.queryByText('Not in Para')).toBeNull();
  },
};

/** The links on their way: the In Para cells are grey bars; the rest of the table works. */
export const InParaLoading: Story = {
  args: { drawnState: { status: 'loading' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('Checking').length).toBeGreaterThan(0);
  },
};

/** Filtered by In Para while the links are on their way: grey rows, not a wrong list. */
export const InParaFilteredLoading: Story = {
  args: { drawnState: { status: 'loading' }, query: { ...DEFAULT_QUERY, inPara: ['yes'] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading OSM routes');
    await expect(canvas.queryByText('1–50 of 120')).toBeNull();
  },
};

/** The links could not be read, no In Para filter: each In Para cell is a dash, "Unknown". */
export const InParaUnknown: Story = {
  args: { drawnState: { status: 'error', onRetry: fn() } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByText('Unknown').length).toBeGreaterThan(0);
  },
};

/** The links could not be read and In Para is filtered: the table says so, with Try again. */
export const InParaFailed: Story = {
  args: {
    drawnState: { status: 'error', onRetry: fn() },
    query: { ...DEFAULT_QUERY, inPara: ['no'] },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Couldn’t check which routes are in Para',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    if (args.drawnState.status === 'error')
      await expect(args.drawnState.onRetry).toHaveBeenCalled();
    // The In Para facet says it too, with its own Try again.
    await userEvent.click(canvas.getByRole('button', { name: 'In Para: No' }));
    await motionAtRest(canvasElement);
    await expect(canvas.getByText('Couldn’t read which routes are in Para.')).toBeVisible();
  },
};
