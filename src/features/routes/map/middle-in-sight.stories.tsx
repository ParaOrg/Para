import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { MiddleInSight } from './middle-in-sight';

/**
 * With no map nothing is read, so each story shows where the dot stands: the middle of a
 * phone-sized frame above a sheet's foot (`--dock-foot`).
 */
const meta = {
  title: 'Features/Routes/MiddleInSight',
  component: MiddleInSight,
  render: (args) => (
    <div
      className="relative h-[640px] w-[360px] bg-surface-secondary"
      style={{ '--dock-foot': '220px' }}
    >
      <MiddleInSight {...args} />
    </div>
  ),
  args: { map: null, isUsed: true, onMoved: fn(), onSettle: fn() },
} satisfies Meta<typeof MiddleInSight>;

export default meta;
type Story = StoryObj<typeof meta>;

const dotOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-testid="middle-in-sight-dot"]');

/** The map moved: the dot at the middle of the map above the sheet, and no ring round it. */
export const Shown: Story = {
  play: async ({ canvasElement }) => {
    await expect(dotOf(canvasElement)).toBeVisible();
  },
};

/** The camera on the commuter, or a card open: no dot. */
export const Hidden: Story = {
  args: { isUsed: false },
  play: async ({ canvasElement }) => {
    await expect(dotOf(canvasElement)).not.toBeVisible();
  },
};
