import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { GoHereNone } from './go-here-none';
import { NO_WAYS } from './go-here-story-data';
import { STORY_FROM, STORY_PLACE } from './go-here-story-page';
import { nearestParaPlaces, type NearestPlace } from '../model/nearest-para-places';

const [ESPANA, LEGARDA] = nearestParaPlaces(
  { place: STORY_PLACE, from: STORY_FROM, isFromPlace: false },
  NO_WAYS.index,
);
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
    hereName: 'here',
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
    await expect(
      canvas.getByRole('heading', { name: 'Nearest places with a ride from here' }),
    ).toBeVisible();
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
export const FromThePlace: Story = {
  args: { isFromPlace: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', { name: 'Nearest places with a ride to here' }),
    ).toBeVisible();
  },
};

/** The narrowest phone: the list's heading stays on one line. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const heading = within(canvasElement).getByRole('heading', { name: /^Nearest places/ });
    await document.fonts.ready;
    // 12 over it, its one line of 16, and 4 under it.
    await expect(heading.offsetHeight).toBe(32);
  },
};

/** From a start picked with location off: named, where the commuter's own is "here". */
export const FromAPickedStart: Story = {
  args: { hereName: 'Farmers Plaza' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/no single ride from Farmers Plaza to UST España/),
    ).toBeVisible();
    await expect(
      within(canvasElement).getByRole('heading', {
        name: 'Nearest places with a ride from Farmers Plaza',
      }),
    ).toBeVisible();
  },
};

/** No ride goes anywhere from there: only that there is none, and no empty heading. */
export const NothingNear: Story = {
  args: { nearest: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/^Nearest places/)).toBeNull();
    await expect(canvas.queryByText(/nearest to it/)).toBeNull();
  },
};

/** Long names: the sentence wraps, a row cuts. */
export const LongNames: Story = {
  args: {
    placeName: 'Polytechnic University of the Philippines Sta. Mesa Gate 2',
    nearest: [{ ...TERMINAL, name: 'Parañaque Integrated Terminal Exchange, Bay 12 to 24' }],
  },
};
