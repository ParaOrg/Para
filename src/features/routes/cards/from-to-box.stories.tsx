import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { FromToBox } from './from-to-box';

/** Go here's two ends in one box, and ⇅ that swaps them (Figma FromToBox, 5386:2721). */
const meta = {
  title: 'Features/Routes/FromToBox',
  component: FromToBox,
  args: { start: 'Your location', end: 'UST España', onSwap: fn() },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 bg-bg-surface pt-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FromToBox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** From where the commuter is, to the place. */
export const FromYou: Story = {
  play: async ({ args, canvasElement }) => {
    const swap = within(canvasElement).getByRole('button', { name: 'Swap start and destination' });
    await userEvent.click(swap);
    await expect(args.onSwap).toHaveBeenCalledOnce();
  },
};

/** Swapped: from the place, back to the commuter. */
export const Swapped: Story = { args: { start: 'UST España', end: 'Your location' } };

/** A name too long for the box is cut with "…". */
export const LongName: Story = {
  args: { end: 'Polytechnic University of the Philippines Sta. Mesa Main Campus Gate 2' },
};
