import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ConflictFooter } from './conflict-footer';

const meta = {
  title: 'Features/Studio/ConflictFooter',
  component: ConflictFooter,
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-raised font-sn-pro">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: { onKeep: fn(), isKeeping: false, onDiscard: fn(), draftBusy: null },
} satisfies Meta<typeof ConflictFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The two ways on, nothing asked here (the panel asks). */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Keep my draft' }));
    await expect(args.onKeep).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Discard my draft' }));
    await expect(args.onDiscard).toHaveBeenCalledOnce();
  },
};

/** Keeping: its button says so, and neither can be pressed. */
export const Keeping: Story = {
  args: { isKeeping: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Keeping…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Discard my draft' })).toBeDisabled();
  },
};
