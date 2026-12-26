import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SavedRoutesStatus } from './saved-routes-status';

const meta = {
  title: 'Features/Studio/SavedRoutesStatus',
  component: SavedRoutesStatus,
  parameters: { layout: 'fullscreen' },
  args: { config: null, hasFailed: false, isReading: false, onRetry: fn() },
  decorators: [
    (Story) => (
      <div className="@container relative h-60 bg-para-surface-sunken">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SavedRoutesStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reading: Story = { args: { isReading: true } };

export const Failed: Story = {
  args: { hasFailed: true },
  play: async ({ canvasElement, args }) => {
    const alert = within(canvasElement).getByRole('alert');
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

/** The studio's own settings are wrong: reading again would not help, so it is not offered. */
export const NotSetUp: Story = {
  args: { config: 'VITE_SUPABASE_URL is missing.' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};
