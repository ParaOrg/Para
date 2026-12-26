import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LineNotice } from './line-notice';

const meta = {
  title: 'Features/Studio/LineNotice',
  component: LineNotice,
  parameters: { studio: true },
  decorators: [
    (Story) => (
      <div className="w-84 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LineNotice>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A return trip that starts away from where the other way ends (D8). */
export const Information: Story = {
  args: { kind: 'info', text: 'This line starts 180 m from where To Kalayaan ends.' },
};

/** Something to do about it, under the words (D7). */
export const WarningWithAction: Story = {
  args: {
    kind: 'warning',
    text: 'An ikot ends where it began. This line ends 140 m from its start.',
    action: { label: 'Go back and close it', onClick: fn() },
  },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button'));
    await expect(args.action?.onClick).toHaveBeenCalledOnce();
  },
};

/** A line picked for the empty slot that runs the way already drawn (D8): long words wrap. */
export const LongWarning: Story = {
  args: {
    kind: 'warning',
    text: 'This line runs the same way as To Kalayaan, and the empty slot is for the other way. Check it, or redraw it from its other end, before you save.',
  },
};

/** Stretches of a restored drawing on their way (D12). */
export const Waiting: Story = {
  args: { kind: 'waiting', text: '2 stretches are waiting for the router.' },
};
