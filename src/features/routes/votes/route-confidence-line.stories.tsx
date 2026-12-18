import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { RouteConfidenceLine } from './route-confidence-line';

/**
 * A route's confidence level on the public map's trip card, from 5 votes, on a phone-wide sheet,
 * 16 in. A stand-in look (ADR 0017): a mark, words and a colour, never the colour alone.
 */
const meta = {
  title: 'Features/Routes/RouteConfidenceLine',
  component: RouteConfidenceLine,
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-surface px-4 py-4">
        <Story />
      </div>
    ),
  ],
  args: { confidence: { level: 'high', votes: 12 } },
} satisfies Meta<typeof RouteConfidenceLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MostSayRight: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('route-confidence')).toHaveTextContent(
      'Most riders say this route is right · 12 votes',
    );
  },
};

export const Split: Story = { args: { confidence: { level: 'mixed', votes: 7 } } };

export const MostSayWrong: Story = { args: { confidence: { level: 'low', votes: 5 } } };

/** Fewer than 5 votes: nothing is drawn. */
export const NotEnoughVotes: Story = {
  args: { confidence: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('route-confidence')).toBeNull();
  },
};
