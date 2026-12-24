import type { Meta, StoryObj } from '@storybook/react-vite';

import { WalkIcon } from './walk-icon';

/** Temaki's pedestrian, before a walk's words on Go here's rows and trip card. */
const meta = {
  title: 'Features/Routes/WalkIcon',
  component: WalkIcon,
  decorators: [
    (Story) => (
      <div className="flex w-[393px] bg-bg-surface p-4 text-text-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WalkIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At 20, in the words' colour around it (text/primary here). */
export const Default: Story = {};

/** It takes whatever colour its words have: text/secondary here. */
export const InSecondaryWords: Story = {
  decorators: [
    (Story) => (
      <div className="flex text-text-secondary">
        <Story />
      </div>
    ),
  ],
};
