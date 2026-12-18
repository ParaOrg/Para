import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { RouteVoteCounts } from './route-vote-counts';

/** A route's votes under the studio's trip card, as only editors see them. Sample counts only. */
const meta = {
  title: 'Features/Studio/RouteVoteCounts',
  component: RouteVoteCounts,
  // At the trip card's width, under the route's facts.
  decorators: [
    (Story) => (
      <div className="w-92.25 bg-surface">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: { votes: { yes: 3, maybe: 1, no: 2 } },
} satisfies Meta<typeof RouteVoteCounts>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Over 5: commuters see a level from the next publish. */
export const Counted: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('route-vote-counts')).toHaveTextContent(
      'Yes 3 · Maybe 1 · No 2 (6)',
    );
  },
};

/** Under 5: counted here, not shown to commuters yet. */
export const UnderFive: Story = { args: { votes: { yes: 2, maybe: 0, no: 1 } } };

export const NoneYet: Story = { args: { votes: { yes: 0, maybe: 0, no: 0 } } };

export const Loading: Story = { args: { votes: 'loading' } };

export const CouldNotRead: Story = { args: { votes: 'error', onRetry: fn() } };
