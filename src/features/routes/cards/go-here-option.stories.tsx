import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { GoHereOption } from './go-here-option';
import { EIGHT_WAYS, LONG_WAY } from './go-here-story-data';
import { STORY_FROM, STORY_PLACE } from './go-here-story-page';
import { oneRideOptions, type OneRideOption } from '../model/one-ride-options';
import type { Direction } from '../model/routes';

const [JEEP, BUS, TRAIN] = oneRideOptions(STORY_FROM, STORY_PLACE.at, EIGHT_WAYS.index).options;
const [LONG] = oneRideOptions(STORY_FROM, STORY_PLACE.at, LONG_WAY.index).options;

/** The jeep's option as another ride's: its name, its mode, its loop. */
const as = (name: string, route: Partial<Direction['route']>, stops?: [string, string]) => ({
  ...JEEP,
  direction: { ...JEEP.direction, name, route: { ...JEEP.direction.route, ...route } },
  ...(stops && {
    boardAt: { ...JEEP.boardAt, name: stops[0] },
    getOffAt: { ...JEEP.getOffAt, name: stops[1] },
  }),
});

/**
 * One way there in Go here's list (Figma GoHereOption, 5386:2713): the ride, what to look for, its
 * two walks, and the fare for the ride between its two hintuans.
 */
const meta = {
  title: 'Features/Routes/GoHereOption',
  component: GoHereOption,
  args: { option: JEEP, fare: '₱13', onOpen: fn() },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 bg-bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoHereOption>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A jeep with its signboard's words. */
export const Jeep: Story = {
  play: async ({ args, canvasElement }) => {
    const row = within(canvasElement).getByRole('button', {
      name: /Jeep · Cubao to Divisoria.*Signboard: CUBAO – DIVISORIA via España.*Walk 180 m to board · 90 m from your stop.*₱13/,
    });
    await userEvent.click(row);
    await expect(args.onOpen).toHaveBeenCalledOnce();
  },
};

/** A route with no signboard text on Para: the line is left out. */
export const NoSignboard: Story = { args: { option: BUS } };

/** A train says where to board and get off. */
export const Train: Story = {
  args: { option: TRAIN, fare: '₱20' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('LRT-2 · Westbound to Recto')).toBeVisible();
    await expect(
      canvas.getByText('Board at Araneta Center–Cubao, get off at Legarda'),
    ).toBeVisible();
  },
};

/** The EDSA Carousel, as a train. */
export const Carousel: Story = {
  args: {
    option: as('Monumento → PITX', { mode: 'busway' }, ['Main Avenue', 'Ayala']),
    fare: '₱30',
  },
};

/** The ferry: its two stations, and no fare to pay. */
export const Ferry: Story = {
  args: {
    option: as('Pinagbuhatan → Escolta', { mode: 'ferry' }, ['Guadalupe', 'Santa Ana']),
    fare: 'Free',
  },
};

/** A loop goes by its own name: it has no two ends. */
export const Loop: Story = {
  args: { option: as('UP – Ikot', { isLoop: true, signboard: 'UP – Ikot' }) },
};

/** Two ways of one title in the list: each says what its route goes via. */
export const Via: Story = {
  args: { option: as('SM Fairview → Tala', { via: 'Maligaya' }), isViaSaid: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Jeep · SM Fairview to Tala via Maligaya'),
    ).toBeVisible();
  },
};

/** A mode with no drawing of its own: no icon and no word for it. */
export const NoVehicle: Story = { args: { option: as('Cubao → BGC', { mode: 'p2p' }) } };

/** No fare to be had: the words have the row to themselves. */
export const NoFare: Story = { args: { fare: null } };

/** The fare on its way: its room is kept, unseen, and nothing is said of it. */
export const FareComing: Story = {
  args: { fare: null, fareRoom: '₱00–00' },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole('button');
    await expect(row).not.toHaveAccessibleName(expect.stringContaining('₱'));
    await expect(within(row).getByText('₱00–00')).not.toBeVisible();
  },
};

/** The same row as the fare comes, its words where they were. */
export const FareCome: Story = { args: { fare: '₱22–24', fareRoom: '₱00–00' } };

/** Long words wrap, none cut; the fare keeps to the first line. */
export const LongWords: Story = {
  args: { option: LONG satisfies OneRideOption },
};
