import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import type { DirectionRow } from '@/features/routes/model/routes';

import { groupBySignboard } from './hotspot-checks';
import { PassesThrough } from './passes-through';
import { sampleDirection } from './sample-directions';

/** One route's two ways, under its name. Sample directions only, not read from Supabase. */
function route(from: string, to: string): DirectionRow[] {
  const there = sampleDirection(from, to);
  return [there, { ...there, id: `${there.id}-back`, name: `${to} → ${from}`, reversed: true }];
}

/**
 * A hintuan's routes on the hotspot panel (HotspotPanel): the directions that
 * pass under the outline and stop there, read-only: its outline and its bound decide.
 */
const meta = {
  title: 'Features/Studio/PassesThrough',
  component: PassesThrough,
  decorators: [
    (Story) => (
      <div className="w-full max-w-96 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: {
    groups: groupBySignboard([
      ...route('Tala', 'SM Fairview'),
      ...route('Novaliches', 'SM Fairview'),
    ]),
  },
} satisfies Meta<typeof PassesThrough>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two routes pass under it, a line for each of their ways. */
export const AFewRoutes: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Tala to SM Fairview')).toBeVisible();
    await expect(canvas.getAllByText('To SM Fairview')).toHaveLength(2);
    await expect(canvas.getByText('To Tala')).toBeVisible();
    await expect(canvas.queryByText(/beside/)).toBeNull();
  },
};

/** One way of a route stops beside the box rather than under it (ADR 0013): said of that way alone. */
export const BesideOneWay: Story = {
  args: { besideIds: new Set(['jeepney-Novaliches-SM Fairview']) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('To SM Fairview · runs beside the box')).toBeVisible();
    await expect(canvas.getAllByText(/beside/)).toHaveLength(1);
  },
};

/** No saved route passes under it yet. */
export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/No saved route passes under this outline yet/),
    ).toBeVisible();
  },
};

/** Routes pass, but its bound has every one skip it, which the bound's own list says: nothing here. */
export const EverySkipped: Story = {
  args: { groups: [], isEverySkipped: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Passes through/)).toBeNull();
  },
};

/** The lines near the outline are still being read, and none is known yet: it does not say that none pass. */
export const Reading: Story = {
  args: { groups: [], isReading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/Passes through/)).toBeNull();
    await expect(canvas.queryByText(/No saved route passes/)).toBeNull();
  },
};

/**
 * At a phone's width, in the panel's full-screen sheet, the ways wrapping
 * under their route: the sheet follows the viewport, not this box.
 */
export const Phone: Story = {
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
