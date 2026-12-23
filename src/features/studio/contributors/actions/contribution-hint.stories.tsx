import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { ContributionHint } from './contribution-hint';

const meta = {
  title: 'Features/Studio/ContributionHint',
  component: ContributionHint,
  args: { onForget: fn() },
  decorators: [
    (Story) => (
      <div className="relative h-64 bg-neutral-200 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContributionHint>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Direction: Story = {
  args: { source: { kind: 'direction', names: { start: 'SM Fairview', end: 'Cubao' } } },
};

export const DirectionWithoutNames: Story = {
  args: { source: { kind: 'direction', names: { start: '', end: '' } } },
};

/** After a reload: the drawing is kept, the names its phone gave are not. */
export const DirectionAfterReload: Story = {
  args: { source: { kind: 'direction', names: null } },
};

export const Hintuan: Story = {
  args: { source: { kind: 'hintuan', names: null } },
};
