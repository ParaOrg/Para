import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { OsmRouteListCard } from './osm-route-list-card';
import type { OsmRouteSummary } from './osm-route-schema';

/** Invented, as the design's samples are. */
const ROUTE: OsmRouteSummary = {
  id: 14820931,
  kind: 'jeepney',
  ref: 'T436',
  name: 'Philcoa – SM North EDSA',
  from: 'Philcoa',
  to: 'SM North EDSA',
  network: 'LTFRB',
  operator: '',
  version: 14,
  lastEdit: '2026-11-18',
  gapCount: 0,
  stopCount: 14,
  isClipped: false,
  coarse: [],
};

const meta = {
  title: 'Features/Studio/OsmRouteListCard',
  component: OsmRouteListCard,
  decorators: [
    (Story) => (
      <ul className="w-90 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </ul>
    ),
  ],
  args: { route: ROUTE, inPara: 'yes', isSelected: false, onOpen: fn() },
} satisfies Meta<typeof OsmRouteListCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** In Para, with nothing to mend. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button'));
    await expect(args.onOpen).toHaveBeenCalledWith(ROUTE.id);
  },
};

/** What it needs is said beside the badge. */
export const NeedsWork: Story = {
  args: { route: { ...ROUTE, kind: 'uv', gapCount: 2, stopCount: 0 }, inPara: 'no' },
};

/** The links still being read: a grey bar in the badge's place. */
export const Checking: Story = { args: { inPara: 'loading' } };

/** A long name breaks over lines, never past the card. */
export const LongContent: Story = {
  args: {
    route: {
      ...ROUTE,
      name: 'Bagong Silang Phase 5 – SM City Fairview via Quirino Highway, Commonwealth Avenue and Regalado',
      ref: 'PUJ-2026-LONG',
      gapCount: 12,
      isClipped: true,
    },
    inPara: 'no',
  },
};
