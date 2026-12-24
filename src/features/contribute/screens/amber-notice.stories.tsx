import type { Meta, StoryObj } from '@storybook/react-vite';

import { AmberNotice } from './amber-notice';

const meta = {
  title: 'Features/Contribute/AmberNotice',
  component: AmberNotice,
  args: {
    place: 'map',
    icon: 'noLocation',
    title: 'Para can’t find your phone',
    body: 'Time still counts. The line goes on by itself when your location is back.',
  },
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AmberNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Over the recording card, no position coming in (1f, 5448:5990). */
export const OnTheMap: Story = {};

/** On the Save form, the recording stopped at the longest it may be (2c, 5449:7516). */
export const OnTheForm: Story = {
  args: {
    place: 'form',
    icon: 'info',
    title: 'Stopped at 6 hours',
    body: 'Everything up to here is kept.',
  },
};
