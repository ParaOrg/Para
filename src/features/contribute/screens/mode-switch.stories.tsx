import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ModeSwitch } from './mode-switch';

const meta = {
  title: 'Features/Contribute/ModeSwitch',
  component: ModeSwitch,
  args: { mode: 'walk', onSwitch: fn() },
  decorators: [
    (Story) => (
      <div className="flex bg-surface p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ModeSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Recording on Lakad (5469:32425): a tap on Sakay switches, one on Lakad does nothing. */
export const Lakad: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const lakad = canvas.getByRole('button', { name: 'Lakad' });
    await expect(lakad).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(lakad);
    await expect(args.onSwitch).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: 'Sakay' }));
    await expect(args.onSwitch).toHaveBeenCalledOnce();
  },
};

/** Recording on Sakay (5469:32424). */
export const Sakay: Story = { args: { mode: 'ride' } };
