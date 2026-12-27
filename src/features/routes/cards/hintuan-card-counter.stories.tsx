import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { HintuanCardCounter } from './hintuan-card-counter';

/** Figma's HintuanCardRouteCounter (3851:12206): the count of routes and SWITCH. */
const meta = {
  title: 'Features/Routes/HintuanCardCounter',
  component: HintuanCardCounter,
  args: {
    count: '2 routes pass here',
    words: { way: 'Vice Versa', wayTo: 'Vice Versa' },
    isBack: false,
    canSwitch: true,
    onFlip: fn(),
  },
  decorators: [
    (Story) => (
      <div className="relative h-24 w-96 bg-neutral-100 pt-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HintuanCardCounter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each route its default way showing: SWITCH says Vice Versa, as the map's control does. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const flip = within(canvasElement).getByTestId('card-flip');
    await expect(flip).toHaveAccessibleName('Vice Versa');
    await expect(flip).toHaveAccessibleDescription('turns every route round');
    await expect(flip).toHaveAttribute('aria-pressed', 'false');
  },
};

/** One route: the verb agrees with the count. */
export const OneRoute: Story = { args: { count: '1 route passes here' } };

/** No box is passed the other way: SWITCH rests disabled, neither pressed nor described. */
export const NothingTheOtherWay: Story = {
  args: { canSwitch: false, isBack: true },
  play: async ({ canvasElement }) => {
    const flip = within(canvasElement).getByTestId('card-flip');
    await expect(flip).toBeDisabled();
    await expect(flip).not.toHaveAttribute('aria-pressed');
    await expect(flip).not.toHaveAttribute('aria-describedby');
  },
};

/** The other way round showing: the same word, pressed for a screen reader. */
export const TheWayBack: Story = {
  args: { isBack: true },
  play: async ({ canvasElement }) => {
    const flip = within(canvasElement).getByTestId('card-flip');
    await expect(flip).toHaveAccessibleName('Vice Versa');
    await expect(flip).toHaveAttribute('aria-pressed', 'true');
  },
};

/** A train: SWITCH names the other bound, which turns as it does, so its hint says the bound shown. */
export const TrainBounds: Story = {
  args: { words: { way: 'Southbound', wayTo: 'Northbound' } },
  play: async ({ canvasElement }) => {
    const flip = within(canvasElement).getByTestId('card-flip');
    await expect(flip).toHaveAccessibleName('Northbound');
    await expect(flip).toHaveAccessibleDescription('Southbound showing, turns to Northbound');
    await expect(flip).not.toHaveAttribute('aria-pressed');
  },
};

/** Only loops pass here: they have no way back, so no SWITCH at all. */
export const OnlyLoops: Story = {
  args: { count: '1 route passes here', words: null, canSwitch: false },
};
