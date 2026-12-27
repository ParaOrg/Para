import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LineRunsSection } from './line-runs-section';
import { routedStretch, SAMPLE_POINTS, straightStretch } from '../drawing/sample-drawing';

const [first, second, third, fourth] = SAMPLE_POINTS;
const ROUTED = [
  routedStretch(first, second),
  routedStretch(second, third),
  routedStretch(third, fourth),
];

const meta = {
  title: 'Features/Studio/LineRunsSection',
  component: LineRunsSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-default p-4">
        <Story />
      </div>
    ),
  ],
  args: { segments: ROUTED, isShown: false, onShownChange: fn() },
} satisfies Meta<typeof LineRunsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

/** All of it follows the streets: nothing by hand to show on the map, so nothing offers to. */
export const AllStreets: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('None')).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** Part of it drawn by hand (Figma 5448:3118), striped as well as orange. */
export const SomeByHand: Story = {
  args: { segments: [ROUTED[0], straightStretch(second, third), ROUTED[2]] },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Show on route' }));
    await expect(args.onShownChange).toHaveBeenCalledWith(true);
  },
};

/** Marked on the map now: the same button takes the marks away. */
export const ShownOnRoute: Story = {
  args: { ...SomeByHand.args, isShown: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Hide on route' }),
    ).toHaveAttribute('aria-pressed', 'true');
  },
};
