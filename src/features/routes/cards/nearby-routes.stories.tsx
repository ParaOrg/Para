import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NearbyRoutes } from './nearby-routes';
import { EVER, NEARBY_STORY_ROUTES } from './nearby-routes-story-data';

const meta = {
  title: 'Features/Routes/NearbyRoutes',
  component: NearbyRoutes,
  decorators: [
    (Story) => (
      <div className="flex w-97.5 flex-col">
        <Story />
      </div>
    ),
  ],
  args: { routes: NEARBY_STORY_ROUTES, isFromMiddle: false, onRoute: fn() },
} satisfies Meta<typeof NearbyRoutes>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Two routes near, a card each and nearest first (here a bus before a jeep, against the route
 * list's order by mode), and no title. A way opens its trip from its place to board.
 */
export const TwoRoutes: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const cards = canvas.getAllByTestId('near-origin');
    await expect(cards.map((card) => card.dataset.livery)).toEqual(['bus', 'jeep']);
    // The one heading is a screen reader's, as the route list's.
    await expect(canvas.getByRole('heading', { name: 'Routes near' })).toHaveClass('sr-only');
    const firstWay = canvas.getAllByTestId('near-item')[0];
    await userEvent.click(firstWay);
    await expect(args.onRoute).toHaveBeenCalledWith(
      expect.objectContaining({ id: firstWay.dataset.direction }),
      'bus',
      expect.objectContaining({ id: EVER.ways[0].board.id }),
    );
  },
};

/** One route near: a single card. */
export const OneRoute: Story = { args: { routes: [EVER] } };
