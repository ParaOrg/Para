import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NearbyRoutes } from './nearby-routes';
import { EVER, NEARBY_STORY_PLACES } from './nearby-routes-story-data';
import { HEAD_FIRST } from '../model/departures';

const meta = {
  title: 'Features/Routes/NearbyRoutes',
  component: NearbyRoutes,
  decorators: [
    (Story) => (
      <div className="flex w-96 flex-col">
        <Story />
      </div>
    ),
  ],
  args: { places: NEARBY_STORY_PLACES, way: HEAD_FIRST, onRoute: fn() },
} satisfies Meta<typeof NearbyRoutes>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Two places to board near: their routes as plain RouteCards, nearest first (here a bus before a
 * jeep, against the route list's order by mode), and nothing else: no title, no place's name. A
 * row opens its trip from its place to board.
 */
export const TwoPlaces: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const origins = canvas.getAllByTestId('near-origin');
    await expect(origins.map((card) => card.dataset.livery)).toEqual(['bus', 'jeep']);
    for (const text of ['Lagro Hintuan 1', 'Ever Gotesco Commonwealth'])
      await expect(canvas.queryByText(text)).toBeNull();
    // The one heading is a screen reader's, as the route list's.
    await expect(canvas.getByRole('heading', { name: 'Routes near' })).toHaveClass('sr-only');
    const firstRow = canvas.getAllByTestId('near-item')[0];
    await userEvent.click(firstRow);
    await expect(args.onRoute).toHaveBeenCalledWith(
      expect.objectContaining({ id: firstRow.dataset.direction }),
      expect.any(String),
      expect.objectContaining({ id: NEARBY_STORY_PLACES[0].hotspot.id }),
    );
  },
};

/** One route near: a single card. */
export const OneRoute: Story = { args: { places: [EVER] } };
