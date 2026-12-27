import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LocateTool } from './locate-tool';

const meta = {
  title: 'Features/Studio/LocateTool',
  component: LocateTool,
  args: { state: 'off', canTurn: false, heading: null, status: 'off', onPress: fn() },
  decorators: [
    (Story) => (
      <div className="flex justify-end bg-para-surface-sunken p-4 pl-60">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LocateTool>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Turn on my location' }),
    );
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};

/** Its tooltip stands by itself: it says what is happening. */
export const Asking: Story = {
  args: { state: 'asking', status: 'asking' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Finding you…')).toBeVisible();
  },
};

export const MovedAway: Story = { args: { state: 'away', status: 'on' } };

/** A computer has no compass: a press brings the map back, and the tool stays white. */
export const Following: Story = { args: { state: 'following', status: 'on' } };

export const FollowingOnAPhone: Story = {
  args: { state: 'following', canTurn: true, heading: 40, status: 'on' },
};

export const Turned: Story = { args: { state: 'turned', canTurn: true, status: 'on' } };
