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
const ghostOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-testid="middle-in-sight-ghost"]');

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
    await expect(ghostOf(canvasElement)).not.toBeVisible();
  },
};

/**
 * The map moving: the dot a ghost till the map rests and the routes are read. Its eyes here are
 * none: the page hands it the commuter's dot's (Features/Locator/LocatorEyes shows the two).
 */
export const Ghost: Story = {
  play: async ({ canvasElement }) => {
    // What a move's start writes, with no map here to move.
    dotOf(canvasElement)?.toggleAttribute('data-moving', true);
    await expect(ghostOf(canvasElement)).toBeVisible();
  },
};

/** The camera on the commuter, or a card open: no dot. */
export const Hidden: Story = {
  args: { isUsed: false },
  play: async ({ canvasElement }) => {
    await expect(dotOf(canvasElement)).not.toBeVisible();
  },
};
