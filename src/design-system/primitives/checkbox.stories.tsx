import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { Checkbox } from './checkbox';

const meta = {
  title: 'DesignSystem/Primitives/Checkbox',
  component: Checkbox,
  args: { label: 'I am 18 or older', onChange: fn() },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Unticked. A tap on the words ticks it, and Space does from the keyboard. */
export const Unticked: Story = {
  play: async ({ args, canvas }) => {
    const box = canvas.getByRole('checkbox', { name: 'I am 18 or older' });
    await expect(box).not.toBeChecked();
    await expect(box.getBoundingClientRect().width).toBe(24);
    await expect(box.getBoundingClientRect().height).toBe(24);
    await userEvent.click(canvas.getByText('I am 18 or older'));
    await expect(box).toBeChecked();
    await userEvent.keyboard(' ');
    await expect(box).not.toBeChecked();
    await expect(args.onChange).toHaveBeenCalledTimes(2);
  },
};

/** Ticked: the brand fill and a white check. */
export const Ticked: Story = { args: { defaultChecked: true } };

/** From the keyboard: the outline thickens to brand. */
export const Focused: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('checkbox')).toHaveFocus();
  },
};

/** Ticked and focused, which is not drawn: a ring outside the box, which is brand already. */
export const TickedAndFocused: Story = { ...Focused, args: { defaultChecked: true } };

/** Not designed: opacity/60, as Switch's disabled. */
export const Disabled: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Checkbox label="Unticked" disabled />
      <Checkbox label="Ticked" disabled defaultChecked />
    </div>
  ),
};

/** Not open to a tick for now, looking as Disabled does: the focus stays on it. */
export const AriaDisabled: Story = {
  args: { 'aria-disabled': true, checked: true },
  play: async ({ args, canvas }) => {
    const box = canvas.getByRole('checkbox');
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await expect(box).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalled();
  },
};

/** A second line under the words (5425:3676), heard after the name. */
export const WithDescription: Story = {
  args: {
    label: 'Also delete the rides I sent',
    description: 'Leave this empty to keep them for the map only.',
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('checkbox', { name: 'Also delete the rides I sent' }),
    ).toHaveAccessibleDescription('Leave this empty to keep them for the map only.');
  },
};

/**
 * A phone's width: the consent screen's row, whose link sits beside the Checkbox, outside what
 * ticks it (5417:4150), and words that wrap, which keep the box at their first line.
 */
export const PhoneSpecimen: Story = {
  render: () => (
    <div className="@container flex w-[393px] flex-col gap-4 bg-bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <Checkbox label="I am 18 or older" />
        <a
          href="#under-18"
          className="shrink-0 font-sn-pro text-sm/5 font-semibold text-brand-surface underline"
        >
          I’m under 18
        </a>
      </div>
      <Checkbox label="A long line of words that has to wrap onto a second line at a phone’s width" />
      <Checkbox
        defaultChecked
        label="A long line of words with a second one under it"
        description="The smaller line may wrap as well, and stays under the words rather than under the box."
      />
    </div>
  ),
};
