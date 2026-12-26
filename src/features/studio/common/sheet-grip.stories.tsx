import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { SheetGrip } from './sheet-grip';

const meta = {
  title: 'Features/Studio/SheetGrip',
  component: SheetGrip,
  decorators: [
    (Story) => (
      <div className="h-40 rounded-t-3xl bg-para-surface-default shadow-large">
        <Story />
      </div>
    ),
  ],
  args: { isTall: false, onTallChange: fn() },
} satisfies Meta<typeof SheetGrip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Low, the map in sight over it: a press gives the form more of the screen. */
export const Low: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show more of the form' }));
    await expect(args.onTallChange).toHaveBeenCalledWith(true);
  },
};

/** Tall: a press gives the map back, by the keyboard too. */
export const Tall: Story = {
  args: { isTall: true },
  play: async ({ args, canvas }) => {
    canvas.getByRole('button', { name: 'Show more of the map' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onTallChange).toHaveBeenCalledWith(false);
  },
};
