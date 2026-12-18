import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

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

const lookOf = (canvasElement: HTMLElement) => {
  const box = canvasElement.querySelector('[data-in-use]');
  return box ? getComputedStyle(box) : null;
};

/** The routes near are the commuter's own: the dot as drawn. */
export const InUse: Story = {
  play: async ({ canvasElement }) => {
    await expect(lookOf(canvasElement)?.opacity).toBe('1');
  },
};

/** The routes near follow the map's middle: the dot faded and grey, a placeholder look. */
export const NotInUse: Story = {
  args: { isInUse: false },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(lookOf(canvasElement)?.opacity).toBe('0.5'));
  },
};
