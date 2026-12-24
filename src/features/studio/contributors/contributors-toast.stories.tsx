import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { ContributorsToast } from './contributors-toast';

const meta = {
  title: 'Features/Studio/ContributorsToast',
  component: ContributorsToast,
  args: { notice: { kind: 'done', text: 'Recording deleted from Para.' }, onDismiss: fn() },
  decorators: [
    (Story) => (
      <div className="relative h-60 w-160 bg-bg-surface-secondary font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContributorsToast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Done: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'Recording deleted from Para.',
    );
  },
};

/** A problem stays until it is dismissed. */
export const Problem: Story = {
  args: {
    notice: { kind: 'problem', text: 'This recording is no longer available.' },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toBeVisible();
  },
};
