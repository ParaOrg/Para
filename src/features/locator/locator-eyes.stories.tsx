import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { MiddleGhost } from '@/features/routes/map/middle-ghost';

import { LocatorEyes } from './locator-eyes';

const meta = {
  title: 'Features/Locator/LocatorEyes',
  component: LocatorEyes,
  decorators: [
    (Story) => (
      <div className="grid min-h-40 min-w-40 place-items-center bg-neutral-200">
        <div className="relative size-7">
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof LocatorEyes>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * On the middle in sight's ghost, as the public map shows it while the map moves: the commuter's
 * dot's eyes, looking about and blinking as his do. Still under reduced motion.
 */
export const OnTheGhost: Story = {
  render: () => <MiddleGhost eyes={<LocatorEyes />} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.locator-eye')).toHaveLength(2);
  },
};
