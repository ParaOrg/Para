import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { BroughtBackNotice } from './brought-back-notice';
import { SAMPLE_POINTS } from '../drawing/sample-drawing';

const meta = {
  title: 'Features/Studio/BroughtBackNotice',
  component: BroughtBackNotice,
  parameters: { studio: true },
  decorators: [
    (Story) => (
      <div className="w-84 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BroughtBackNotice>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Brought back whole, and how old it is. */
export const Dated: Story = {
  args: {
    draw: { broughtBack: { points: SAMPLE_POINTS, savedAt: 0, ago: '2 hours ago' }, waiting: 0 },
  },
};

/** Closed while the router was still working. */
export const StretchesWaiting: Story = {
  args: {
    draw: { broughtBack: { points: SAMPLE_POINTS, savedAt: 0, ago: '5 minutes ago' }, waiting: 2 },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('2 stretches are waiting for the router.'),
    ).toBeVisible();
  },
};

/** Kept by an older version of the studio, which did not say when. */
export const Undated: Story = {
  args: { draw: { broughtBack: { points: SAMPLE_POINTS, savedAt: null, ago: null }, waiting: 0 } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Your unsaved drawing is back.')).toBeVisible();
  },
};
