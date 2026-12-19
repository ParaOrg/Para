import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';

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

/**
 * The map moved and at rest: the 28 px dot, solid, at the middle of the map above the sheet, no
 * ring round it, and a tap on it going through to the map.
 */
export const AtRest: Story = {
  play: async ({ canvasElement }) => {
    const dot = dotOf(canvasElement);
    await expect(dot).toBeVisible();
    const box = dot?.getBoundingClientRect();
    await expect([box?.width, box?.height]).toEqual([28, 28]);
    await expect(dot && getComputedStyle(dot).pointerEvents).toBe('none');
    await expect(dot && getComputedStyle(dot).opacity).toBe('1');
  },
};

/** The map moving: the dot a ghost, see-through, till the map rests and the routes are read. */
export const Moving: Story = {
  play: async ({ canvasElement }) => {
    const dot = dotOf(canvasElement);
    // What a move's start writes, with no map here to move.
    dot?.toggleAttribute('data-moving', true);
    await waitFor(() => expect(dot && getComputedStyle(dot).opacity).toBe('0.4'));
  },
};

/** The camera on the commuter, or a card open: no dot. */
export const Hidden: Story = {
  args: { isUsed: false },
  play: async ({ canvasElement }) => {
    await expect(dotOf(canvasElement)).not.toBeVisible();
  },
};
