import type { Meta, StoryObj } from '@storybook/react-vite';

import { SessionLoading } from './session-loading';

const meta = {
  title: 'Features/Studio/SessionLoading',
  component: SessionLoading,
  decorators: [
    (Story) => (
      <div className="h-160">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SessionLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 63:132: a saved session being looked up. */
export const Default: Story = {};
