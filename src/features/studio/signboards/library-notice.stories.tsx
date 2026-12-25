import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { LibraryNotice } from './library-notice';

const meta = {
  title: 'Features/Studio/SignboardLibraryNotice',
  component: LibraryNotice,
  decorators: [
    (Story) => (
      <div className="w-96 bg-bg-surface font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { onBack: fn() },
} satisfies Meta<typeof LibraryNotice>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {};
export const CouldNotRead: Story = { args: { onRetry: fn() } };
