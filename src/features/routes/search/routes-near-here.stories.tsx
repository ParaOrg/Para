import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { STORY_DIRECTIONS, STORY_HOTSPOTS, STORY_LANDMARKS } from './commuter-results-story-data';
import { RoutesNearHere } from './routes-near-here';

const [landmark] = STORY_LANDMARKS.landmarks;
const near = STORY_HOTSPOTS.filter(({ id }) => id === 'h1').map((hintuan) => ({
  hintuan,
  distanceM: 320,
  directionIds: STORY_DIRECTIONS.map(({ id }) => id),
}));

/** A landmark picked in search: the hintuans near it, and "Go here" on each. */
const meta = {
  title: 'Features/Routes/Search/RoutesNearHere',
  component: RoutesNearHere,
  args: {
    landmark,
    near,
    directionsAt: () => STORY_DIRECTIONS,
    onPick: fn(),
    onGoHere: fn(),
    onClose: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RoutesNearHere>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Three of a hintuan's routes named, then how many more; its row opens it. */
export const Near: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole('button', { name: /^Cubao Farmers/ });
    await expect(row).toHaveTextContent(/and \d+ more/);
    await userEvent.click(row);
    await expect(args.onPick).toHaveBeenCalledWith(near[0].hintuan);
  },
};

/** "Go here" makes the landmark the goal of a trip from that hintuan. */
export const GoHere: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', {
        name: `Go here: Cubao Farmers, for ${landmark.name}`,
      }),
    );
    await expect(args.onGoHere).toHaveBeenCalledWith(near[0].hintuan);
  },
};

/** No Para hintuan within reach. */
export const None: Story = {
  args: { near: [] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No Para routes near here yet')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await expect(args.onClose).toHaveBeenCalled();
  },
};
