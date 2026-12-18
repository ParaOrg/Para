import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { LocatorInUse } from './locator-in-use';
import { LocatorIndicatorOverlay } from './locator-indicator-overlay';

const meta = {
  title: 'Features/Locator/LocatorInUse',
  component: LocatorInUse,
  args: {
    isInUse: true,
    children: <LocatorIndicatorOverlay haloPx={160} beamDeg={0} />,
  },
  decorators: [
    (Story) => (
      <div className="grid min-h-80 min-w-80 place-items-center overflow-clip bg-neutral-200">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LocatorInUse>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Whether the dot's eyes are drawn as an X each. */
const isCrossEyed = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll('.locator-eye')].every(
    (eye) => getComputedStyle(eye, '::before').content !== 'none',
  );

/** The routes near are the commuter's own: alive, as drawn. */
export const Alive: Story = {
  play: async ({ canvasElement }) => {
    await expect(isCrossEyed(canvasElement)).toBe(false);
  },
};

/**
 * The routes near follow the map's middle: dead, grey (content-disabled) and still, its eyes an
 * X each, not faded. A placeholder look.
 */
export const Dead: Story = {
  args: { isInUse: false },
  play: async ({ canvasElement }) => {
    await expect(isCrossEyed(canvasElement)).toBe(true);
    const eyes = canvasElement.querySelector('.locator-eyes');
    await expect(eyes && getComputedStyle(eyes).animationName).toBe('none');
  },
};
