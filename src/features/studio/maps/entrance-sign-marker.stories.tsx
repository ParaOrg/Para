import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { EntranceSign } from '@/features/routes/cards/entrance-sign';

import { EntranceSignMarker } from './entrance-sign-marker';

const meta = {
  title: 'Features/Studio/EntranceSignMarker',
  component: EntranceSignMarker,
  // A quiet ground, as the studio's map would be.
  decorators: [
    (Story) => (
      <div className="flex w-[393px] justify-center bg-para-surface-pressed p-10">
        <Story />
      </div>
    ),
  ],
  args: { entrance: { line: 'LRT-1', way: 'Southbound' }, onClick: fn() },
} satisfies Meta<typeof EntranceSignMarker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At rest: the sign commuters see. */
export const AtRest: Story = {
  play: async ({ args, canvas }) => {
    const marker = canvas.getByRole('button', { name: 'Southbound entrance' });
    await expect(marker).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(marker);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

/** From the keyboard: two outlines, white inside dark. */
export const Focused: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button')).toHaveFocus();
  },
};

/** Picked: the thick brand frame. The sign stays where it was. */
export const Selected: Story = {
  args: { isSelected: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  },
};

/** Picked, from the keyboard: both. */
export const SelectedAndFocused: Story = { ...Focused, args: { isSelected: true } };

/**
 * Being dragged: the frame goes with the sign, and the page leaves a faint EntranceSign at the old
 * spot. The line between them and the distance are the studio's to draw.
 */
export const Dragged: Story = {
  render: (args) => (
    <div className="flex items-end gap-16">
      <span aria-hidden className="opacity-40">
        <EntranceSign entrance={args.entrance} isDecorative />
      </span>
      <EntranceSignMarker {...args} isSelected />
    </div>
  ),
};
