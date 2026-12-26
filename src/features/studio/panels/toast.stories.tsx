import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { Toast } from './toast';

const meta = {
  title: 'Features/Studio/Toast',
  component: Toast,
  decorators: [
    (Story) => (
      <div className="relative h-40 w-[28rem] bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  args: { onDismiss: fn() },
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A problem: the error red, announced as an alert. */
export const Problem: Story = {
  args: { kind: 'problem', children: 'Could not load the saved routes.' },
};

/** Something done: a neutral surface. SaveToasts announces it. */
export const Success: Story = {
  args: { kind: 'success', children: 'Draft discarded. Published data is unchanged.' },
};
