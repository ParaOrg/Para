import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { SAMPLE_SIGNBOARDS } from './signboard-story-data';
import { SignboardsNotice } from './signboards-notice';

const meta = {
  title: 'Features/Studio/SignboardsNotice',
  component: SignboardsNotice,
  decorators: [
    (Story) => (
      <div className="w-88 bg-para-surface-default">
        <Story />
      </div>
    ),
  ],
  args: { listed: SAMPLE_SIGNBOARDS.slice(0, 2).map((s) => s.src) },
} satisfies Meta<typeof SignboardsNotice>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {};
export const CouldNotRead: Story = { args: { onRetry: fn() } };
export const LoadingWithNone: Story = { args: { listed: [] } };
