import type { Meta, StoryObj } from '@storybook/react-vite';

import { SheetGrabber } from './sheet-grabber';

const meta = {
  title: 'Shared/UI/SheetGrabber',
  component: SheetGrabber,
  decorators: [
    (Story) => (
      <div className="@container w-98 rounded-t-2xl bg-bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SheetGrabber>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Over a search field: 10 under it. */
export const OverField: Story = { args: { over: 'field' } };

/** Over a title: 4 under it. */
export const OverTitle: Story = { args: { over: 'title' } };
