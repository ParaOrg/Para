import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { ChipRadio } from './chip-radio';

const WAYS = ['Northbound', 'Southbound', 'Both ways'];

const meta = {
  title: 'Features/Studio/ChipRadio',
  component: ChipRadio,
  args: { name: 'way', label: 'Northbound', isChosen: true, onChoose: fn() },
  render: (args) => (
    <fieldset className="flex flex-wrap gap-2 font-sn-pro">
      <legend className="sr-only">Way it serves</legend>
      {WAYS.map((way) => (
        <ChipRadio key={way} {...args} label={way} isChosen={args.isChosen && way === args.label} />
      ))}
    </fieldset>
  ),
} satisfies Meta<typeof ChipRadio>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One of the few chosen. */
export const OneChosen: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('radio', { name: 'Northbound' })).toBeChecked();
    await userEvent.click(canvas.getByRole('radio', { name: 'Both ways' }));
    await expect(args.onChoose).toHaveBeenCalledOnce();
  },
};

/** None chosen yet. */
export const NoneChosen: Story = { args: { isChosen: false } };
