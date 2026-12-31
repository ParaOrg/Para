import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { Direction } from '@/features/routes/model/routes';

import { DeleteNote } from './delete-note';
import { DetailMenu } from './detail-menu';
import type { DirectionTab } from './direction-tabs';
import { DraftLockNotice } from './draft-lock-notice';
import { RouteLineActions } from './route-line-actions';
import { RouteLineDetail } from './route-line-detail';
import { RouteSignboardsSection } from './route-signboards-section';
import { RoutesFromHere } from './routes-from-here';
import { PanelNote } from '../common/panel-note';

const route = {
  id: 'r1',
  signboard: null,
  longName: null,
  mode: 'jeepney',
  fareNote: null,
  headHotspotId: 'h1',
  tailHotspotId: 'h2',
  via: 'Maligaya',
  name: 'B. Silang Kanan Ph 5 – SM Fairview',
} as const;

const direction = (id: string, reversed: boolean, isDrawn = true): Direction => ({
  id,
  routeId: 'r1',
  name: reversed ? 'SM Fairview → B. Silang Kanan Ph 5' : 'B. Silang Kanan Ph 5 → SM Fairview',
  originTerminal: null,
  destinationTerminal: null,
  shape: isDrawn
    ? {
        type: 'LineString',
        coordinates: [
          [121.0, 14.7],
          [121.01, 14.75],
        ],
      }
    : null,
  reversed,
  confidence: 'drawn',
  route,
});

const THERE = direction('d1', false);
const BACK = direction('d2', true);
const TWO_WAYS: DirectionTab[] = [
  { direction: THERE, label: 'Northbound', isDrawn: true },
  { direction: BACK, label: 'Southbound', isDrawn: true },
];
const BACK_NOT_DRAWN: DirectionTab[] = [
  { direction: THERE, label: 'Northbound', isDrawn: true },
  { direction: direction('d2', true, false), label: 'To B. Silang Kanan Ph 5', isDrawn: false },
];

const FACTS = { distance: '11.3 km', fare: '₱23', mode: 'Jeep', stops: 5, isLoop: false };

const NO_HOTSPOTS = { hotspots: [], hotspotsAlong: () => [] };
const elsewhere = (id: string, to: string): Direction => ({
  ...direction(id, false),
  routeId: id,
  name: `B. Silang Kanan Ph 5 → ${to}`,
  route: { ...route, id, name: `B. Silang Kanan Ph 5 – ${to}` },
});
const FROM_HERE = ['Philcoa', 'Novaliches', 'Tala', 'Deparo'].map((to, i) => ({
  direction: elsewhere(`o${i + 1}`, to),
  isBothWays: i % 2 === 0,
}));
const handleOpen = fn();

const stop = (id: string, label: string) => ({ id, label, kind: 'hintuan' as const });
const STOPS = [
  stop('s1', 'B. Silang Kanan Phase 5'),
  stop('s2', 'Kanlaon'),
  stop('s3', 'Gesen'),
  stop('s4', 'Maligaya Palengke'),
  stop('s5', 'SM Fairview'),
];

/** A signboard as the studio's bucket serves one: an SVG, black, its words in green. */
const board = (words: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="98" height="40"><rect width="98" height="40" fill="#12110f"/><text x="49" y="26" font-family="sans-serif" font-size="14" font-weight="bold" fill="#3bd16f" text-anchor="middle">${words}</text></svg>`,
  );

const exporter = {
  busyFormat: null,
  problem: null,
  exportAs: fn(async () => undefined),
  retry: fn(),
};

const meta = {
  title: 'Features/Studio/RouteLineDetail',
  component: RouteLineDetail,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div data-map-box className="@container relative h-screen bg-para-surface-page">
        <Story />
      </div>
    ),
  ],
  args: {
    label: 'B. Silang Kanan Ph 5 → SM Fairview',
    title: 'B. Silang Kanan Ph 5 to SM Fairview',
    menu: <DetailMenu onDelete={fn()} />,
    status: 'published',
    about: 'Jeep · via Maligaya',
    tabs: TWO_WAYS,
    selectedId: 'd1',
    onSelect: fn(),
    onAddRoute: fn(),
    facts: FACTS,
    actions: <RouteLineActions exporter={exporter} onEdit={fn()} onExtend={fn()} />,
    stops: STOPS,
    onStop: fn(),
    belowStops: (
      <>
        <RouteSignboardsSection signboards={[board('BAYAN'), board('SM'), board('LITEX')]} />
        <RoutesFromHere routes={FROM_HERE} hotspots={NO_HOTSPOTS} onOpen={handleOpen} />
      </>
    ),
    onBack: fn(),
  },
} satisfies Meta<typeof RouteLineDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Both ways drawn: a tab each, named by its bound; Edit route, Extend and Export's menu (CSV,
 * GeoJSON, JSON; a pick hands focus back), ⋮ with Delete alone, the stops and the other routes out
 * of the same place, two of them until the rest are asked for.
 */
export const TwoWays: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Public');
    const shown = canvas.getByRole('tab', { name: 'Northbound' });
    await expect(shown).toHaveAttribute('aria-selected', 'true');
    shown.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(args.onSelect).toHaveBeenCalledWith('d2');
    const exportButton = canvas.getByRole('button', { name: 'Export' });
    await userEvent.click(exportButton);
    const formats = canvas.getAllByRole('menuitem').map((item) => item.textContent);
    await expect(formats).toEqual(['CSV', 'GeoJSON', 'JSON']);
    await userEvent.click(canvas.getByRole('menuitem', { name: 'GeoJSON' }));
    await expect(exporter.exportAs).toHaveBeenCalledWith('geojson');
    await expect(exportButton).toHaveFocus();
    await userEvent.click(canvas.getByRole('button', { name: 'More' }));
    await expect(canvas.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Delete',
    ]);
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('menu')).toBeNull();
    await expect(args.onBack).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: /Kanlaon/ }));
    await expect(args.onStop).toHaveBeenCalledWith('s2');
    await userEvent.click(canvas.getByRole('button', { name: 'View 2 more destinations' }));
    await userEvent.click(canvas.getByRole('button', { name: /Deparo/ }));
    await expect(handleOpen).toHaveBeenCalledWith(FROM_HERE[3].direction);
  },
};

/** On a phone, a sheet at the foot, and Export's formats in a sheet of their own. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
};

/** The way back not drawn yet: its tab says so, with the ways to add it. */
export const ReturnNotDrawn: Story = {
  args: { tabs: BACK_NOT_DRAWN },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('tab', { name: 'To B. Silang Kanan Ph 5' }));
    await expect(canvas.getByText('This way isn’t drawn yet.')).toBeVisible();
    await expect(args.onSelect).not.toHaveBeenCalledWith('d2');
    await userEvent.click(canvas.getByRole('button', { name: 'Start from an OSM route' }));
    await expect(args.onAddRoute).toHaveBeenLastCalledWith('osm');
    await userEvent.click(canvas.getByRole('button', { name: 'Draw the return trip' }));
    await expect(args.onAddRoute).toHaveBeenLastCalledWith('draw');
  },
};

/** Signed out: Export alone, no ⋮, and an undrawn way that can only be read. */
export const ReadOnly: Story = {
  args: {
    tabs: BACK_NOT_DRAWN,
    menu: undefined,
    onAddRoute: undefined,
    actions: <RouteLineActions exporter={exporter} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: /Edit route|Extend|More/ })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Export' })).toBeVisible();
    await userEvent.click(canvas.getByRole('tab', { name: 'To B. Silang Kanan Ph 5' }));
    await expect(canvas.queryByRole('button', { name: 'Draw the return trip' })).toBeNull();
  },
};

/** Another editor's draft: who has it, Approve, and Edit route that cannot be pressed. */
export const HeldByAnother: Story = {
  args: {
    status: 'draft',
    menu: undefined,
    notice: (
      <DraftLockNotice lock={{ state: 'other', name: 'Marisol' }} onRetry={fn()} onApprove={fn()} />
    ),
    actions: <RouteLineActions exporter={exporter} onEdit={fn()} isHeld />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Edit route' })).toBeDisabled();
  },
};

/** A route that is a draft only: its return trip can be added, and no Extend and no Delete yet. */
export const DraftOnly: Story = {
  args: {
    status: 'draft',
    menu: undefined,
    tabs: BACK_NOT_DRAWN,
    actions: (
      <>
        <RouteLineActions exporter={exporter} onEdit={fn()} />
        <p className="text-sm/5 text-para-text-secondary">
          Extend and Delete come after it is published.
        </p>
      </>
    ),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('tab', { name: 'To B. Silang Kanan Ph 5' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Draw the return trip' }));
    await expect(args.onAddRoute).toHaveBeenCalledWith('draw');
  },
};

/** An ikot: one direction, so no tabs, and no Extend; its tip listed once among its stops. */
export const Loop: Story = {
  args: {
    title: 'UP – Ikot',
    about: 'Jeep · goes round, one direction',
    tabs: [],
    facts: { ...FACTS, isLoop: true, stops: 3 },
    actions: <RouteLineActions exporter={exporter} onEdit={fn()} />,
    stops: [stop('s1', 'Cubao'), stop('s2', 'Kamuning'), stop('s3', 'Kalayaan')],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('tablist')).toBeNull();
    await expect(canvas.getByText('Once round')).toBeVisible();
    await expect(canvas.queryByText('End')).toBeNull();
  },
};

/** No fare and no vehicle known yet: a line each, saying so. */
export const NotPricedYet: Story = {
  args: { about: '', facts: { ...FACTS, fare: undefined, mode: undefined } },
};

/** Stops the line passes before its Start and past its End, past a divider each. */
export const StopsPastItsEnds: Story = {
  args: {
    stops: [
      { ...stop('s0', 'Jordan Plains'), beyond: 'start' },
      ...STOPS,
      { ...stop('s6', 'Quezon City Hall'), beyond: 'end' },
    ],
  },
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByTestId('route-stops');
    await expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      'Jordan PlainsBefore the Start',
      'B. Silang Kanan Phase 5Start',
      'KanlaonHintuan',
      'GesenHintuan',
      'Maligaya PalengkeHintuan',
      'SM FairviewEnd',
      'Quezon City HallPast the End',
    ]);
    await expect(within(list).getAllByRole('listitem')).toHaveLength(STOPS.length + 2);
  },
};

/** Nothing yet: no other route from here (no section), no signboard and no stops, each said so. */
export const Empty: Story = {
  args: { belowStops: <RouteSignboardsSection signboards={[]} />, stops: [] },
};

/** A file on its way: said over the actions, and Export waits. */
export const Exporting: Story = {
  args: {
    actions: (
      <RouteLineActions
        exporter={{ ...exporter, busyFormat: 'csv' }}
        onEdit={fn()}
        onExtend={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Export' })).toBeDisabled();
    await expect(canvas.getByText('Exporting both ways…')).toBeVisible();
  },
};

/** An export that failed: why, and Try again for the same format. */
export const ExportFailed: Story = {
  args: {
    actions: (
      <RouteLineActions
        exporter={{ ...exporter, problem: 'Couldn’t export this route: no connection.' }}
        onEdit={fn()}
        onExtend={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }));
    await expect(exporter.retry).toHaveBeenCalled();
  },
};

/** A delete that stopped halfway: what is gone, what is not, and Try again. */
export const DeleteStopped: Story = {
  args: {
    notice: (
      <DeleteNote
        subjectId="d1"
        standing={{
          subjectId: 'd1',
          state: 'stopped',
          text: 'Your draft was discarded, but the delete did not go through: no connection. The published route is still on the map.',
          onRetry: fn(),
        }}
      />
    ),
  },
};

/** A delete under way. */
export const Deleting: Story = {
  args: { notice: <PanelNote tone="busy">Deleting this direction…</PanelNote> },
};

/** Long names and many stops: the names wrap and the panel scrolls on its own. */
export const LongContent: Story = {
  args: {
    title: 'Bagong Silang Phase 5 Kanan Barangay Hall to SM City Fairview Main Terminal',
    about: 'Jeep · via Quirino Highway and Regalado Avenue',
    stops: Array.from({ length: 18 }, (_, i) =>
      stop(`l${i}`, i % 4 === 0 ? `North Caloocan City Hall Annex Building ${i}` : `Stop ${i}`),
    ),
  },
};
