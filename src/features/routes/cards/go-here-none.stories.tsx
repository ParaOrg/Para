import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { GoHereNone } from './go-here-none';
import { NO_WAYS } from './go-here-story-data';
import { STORY_PLACE } from './go-here-story-page';
import { nearestParaPlaces, type NearestPlace } from '../model/nearest-para-places';

const [ESPANA, LEGARDA] = nearestParaPlaces(STORY_PLACE, NO_WAYS.index);
const TERMINAL: NearestPlace = {
  ...ESPANA,
  hotspot: { ...ESPANA.hotspot, id: 'terminal', kind: 'terminal' },
  name: 'Blumentritt Terminal',
  distanceM: 640,
};

/** No single ride there, and the Para places nearest to the place (Figma frame 10). */
const meta = {
  title: 'Features/Routes/GoHereNone',
  component: GoHereNone,
  args: {
    placeName: STORY_PLACE.name,
    isFromPlace: false,
    nearest: [TERMINAL, ESPANA, LEGARDA],
    onPlan: fn(),
  },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 bg-bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoHereNone>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A terminal, a hintuan and a station, nearest first, each planned to with a tap. */
export const ThreeNearest: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Terminal · 640 m from UST España')).toBeVisible();
    await expect(canvas.getByText('Hintuan · 2.1 km from UST España')).toBeVisible();
    await expect(canvas.getByText('LRT-2 station · 2.6 km from UST España')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: /^Legarda/ }));
    await expect(args.onPlan).toHaveBeenCalledWith({
      name: 'Legarda',
      at: LEGARDA.hotspot.point.coordinates,
      hotspotId: LEGARDA.hotspot.id,
    });
  },
};

/** Swapped: the ride asked for leaves from the place. */
export const FromThePlace: Story = { args: { isFromPlace: true } };

/** No Para place to offer: only that there is no ride. */
export const NothingNear: Story = { args: { nearest: [] } };

/** Long names: the sentence wraps, a row cuts. */
export const LongNames: Story = {
  args: {
    placeName: 'Polytechnic University of the Philippines Sta. Mesa Gate 2',
    nearest: [{ ...TERMINAL, name: 'Parañaque Integrated Terminal Exchange, Bay 12 to 24' }],
  },
};
