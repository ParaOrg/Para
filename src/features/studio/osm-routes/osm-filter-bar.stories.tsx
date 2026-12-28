import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import type { FacetCounts } from './osm-facet-counts';
import { OsmFilterBar } from './osm-filter-bar';
import { DEFAULT_QUERY } from './osm-table-query';

const COUNTS: FacetCounts = {
  needsWork: { gaps: 41, 'no-stops': 63, clipped: 150 },
  networks: [
    { network: 'LTFRB National Capital Region', count: 512 },
    { network: 'PH:PUJ:Laguna', count: 38 },
    { network: '', count: 301 },
  ],
};

const meta = {
  title: 'Features/Studio/OsmFilterBar',
  component: OsmFilterBar,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="h-120 bg-para-surface-default">
        <Story />
      </div>
    ),
  ],
  args: {
    query: DEFAULT_QUERY,
    counts: COUNTS,
    inParaCounts: { status: 'ready', counts: { yes: 12, no: 839 } },
    today: '2026-12-01',
    onChange: fn(),
    onSearch: fn(),
  },
} satisfies Meta<typeof OsmFilterBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Filter's card opened, and one of its facets in it. */
async function openFacet(canvas: ReturnType<typeof within>, facet: string): Promise<void> {
  await userEvent.click(canvas.getByRole('button', { name: 'Filter' }));
  await userEvent.click(canvas.getByRole('button', { name: facet }));
  await motionAtRest(document.body);
}

/** Nothing filtered: no chips and no Clear filters; Filter opens its card on the facets. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Filter' }));
    await motionAtRest(canvasElement);
    await expect(canvas.getByRole('group', { name: 'Filter by' })).toBeVisible();
  },
};

/** Each facet in use has its chip, with ✕; a network is chosen from Filter's card. */
export const Applied: Story = {
  args: {
    query: {
      ...DEFAULT_QUERY,
      edited: { kind: 'preset', preset: '90d' },
      needsWork: ['no-stops'],
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Last 90 days')).toBeVisible();
    await openFacet(canvas, 'Network');
    await userEvent.click(canvas.getByRole('checkbox', { name: /PH:PUJ:Laguna/ }));
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ networks: ['PH:PUJ:Laguna'], page: 1 }),
    );
  },
};

/** Many networks chosen read as a count; a long custom range stays on one chip. */
export const LongContent: Story = {
  args: {
    query: {
      ...DEFAULT_QUERY,
      search: 'Bagong Silang Phase 5 via Quirino Highway and Commonwealth',
      edited: { kind: 'range', from: '2025-01-01', to: '2026-11-30' },
      networks: ['LTFRB National Capital Region', 'PH:PUJ:Laguna', ''],
      needsWork: ['gaps', 'no-stops', 'clipped'],
    },
  },
};

/** The index still on its way: the Network list says so. */
export const NetworksLoading: Story = {
  args: { counts: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await openFacet(canvas, 'Network');
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading…');
  },
};

/** In Para chosen: its chip says Yes, and its values are counted. */
export const InParaApplied: Story = {
  args: { query: { ...DEFAULT_QUERY, inPara: ['yes'] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'In Para: Yes' }));
    await expect(canvas.getByRole('checkbox', { name: /Yes/ })).toBeChecked();
  },
};

/** The links still being read: In Para's values wait. */
export const InParaLoading: Story = {
  args: { inParaCounts: { status: 'loading' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await openFacet(canvas, 'In Para');
    await expect(canvas.getByText('Loading…')).toBeVisible();
  },
};

/** The links could not be read: In Para says so, with Try again. */
export const InParaFailed: Story = {
  args: { inParaCounts: { status: 'error', onRetry: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await openFacet(canvas, 'In Para');
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Couldn’t read which routes are in Para.',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    const { inParaCounts } = args;
    if (inParaCounts.status === 'error') await expect(inParaCounts.onRetry).toHaveBeenCalled();
  },
};
