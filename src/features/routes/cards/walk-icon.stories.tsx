import type { Meta, StoryObj } from '@storybook/react-vite';

import { WalkIcon } from './walk-icon';

/** Temaki's pedestrian, before a walk's words on Go here's rows and trip card. */
const meta = {
  title: 'Features/Routes/WalkIcon',
  component: WalkIcon,
  decorators: [
    (Story) => (
      <div className="flex w-[393px] bg-bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WalkIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The icon alone, at 20. */
export const Default: Story = {};

/**
 * Beside a walk's words, as a step lays them out in frame 11 (12 apart, 14/20 words). Sample
 * words; the step itself is the trip card's (go-here ticket 11).
 */
export const BesideAWalk: Story = {
  render: () => (
    <div className="flex gap-3">
      <WalkIcon />
      <div className="flex flex-col gap-0.5 font-sn-pro text-sm/5">
        <p className="font-semibold text-text-primary">Walk to Aurora Blvd – Cubao</p>
        <p className="text-text-secondary">About 180 m in a straight line</p>
      </div>
    </div>
  ),
};
