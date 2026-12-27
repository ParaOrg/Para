import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { PanelNote } from './panel-note';

const meta = {
  title: 'Features/Studio/PanelNote',
  component: PanelNote,
  decorators: [
    (Story) => (
      <div className="w-86">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PanelNote>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Read out at once, with what can be done about it. */
export const Problem: Story = {
  args: {
    tone: 'problem',
    children:
      'The delete did not go through: no connection. The published route is still on the map.',
    action: { label: 'Try again', onPress: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.action?.onPress).toHaveBeenCalled();
  },
};

export const Locked: Story = {
  args: {
    tone: 'locked',
    children: 'Being changed by Ana Reyes. You can look at it, but not change it.',
  },
};

export const Busy: Story = { args: { tone: 'busy', children: 'Deleting this direction…' } };

export const Warning: Story = {
  args: { tone: 'warning', children: 'This box is far from any road.' },
};

export const Passed: Story = {
  args: { tone: 'passed', children: 'Every route through here was updated.' },
};

/** Nothing is wrong, but it decides what to do next. */
export const Mind: Story = {
  args: { tone: 'mind', children: 'This picture is already in the library.' },
};
