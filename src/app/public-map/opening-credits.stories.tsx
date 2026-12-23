import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import type { MovingMap } from './credits-line';
import { OpeningCredits } from './opening-credits';

/** A map-coloured box as the page holds the line, its explore cards 220 tall along the bottom. */
function mapOf(width: string, cards: string) {
  return function OnMap(Story: () => React.JSX.Element) {
    return (
      <div
        data-dock-host
        className={`@container relative h-160 overflow-clip bg-surface-quaternary ${width}`}
      >
        <Story />
        <div data-testid="cards" className={`absolute bg-surface ${cards}`} />
        <div className="absolute right-4 bottom-59 size-12 rounded-full bg-surface-tertiary @float:bottom-4" />
      </div>
    );
  };
}

const meta = {
  title: 'App/PublicMap/OpeningCredits',
  component: OpeningCredits,
  // With no map to hear, nothing ends the line, so each story holds still.
  args: {
    map: null,
    mapLoad: 'loaded',
    isCovered: false,
    isDocked: false,
    cards: { open: false, snap: 'low' },
    search: { isFloating: false, isRaised: false },
  },
  decorators: [mapOf('w-98.25 [--dock-foot:220px]', 'inset-x-0 bottom-0 h-55')],
} satisfies Meta<typeof OpeningCredits>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On a phone: at the bottom left, 8 over the cards, left of locate-me. */
export const OnPhone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const line = canvas.getByTestId('opening-credits');
    await expect(line).toHaveTextContent(
      /^© OpenStreetMap contributors · .*© OpenMapTiles\.org · © Para contributors$/,
    );
    const cards = canvas.getByTestId('cards').getBoundingClientRect();
    await waitFor(() =>
      expect(Math.round(cards.top - line.getBoundingClientRect().bottom)).toBe(8),
    );
  },
};

/** The narrowest phone, 320 wide: two lines, each credit whole. */
export const OnNarrowPhone: Story = {
  decorators: [mapOf('w-80 [--dock-foot:220px]', 'inset-x-0 bottom-0 h-55')],
};

/** Where the cards float on the left: one line at the bottom right, beside locate-me. */
export const OnWideMap: Story = {
  decorators: [mapOf('w-[72rem]', 'inset-y-0 left-0 w-96')],
};

/** A card open: its own controls stand there, so the line is gone, its words still read out. */
export const WithCardOpen: Story = {
  args: { cards: { open: true, snap: 0.5 }, isDocked: true },
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByTestId('opening-credits');
    await expect(line).not.toHaveAttribute('data-shown');
    await waitFor(() => expect(getComputedStyle(line).opacity).toBe('0'));
  },
};

/** A map that moves as soon as it is heard: by the app's own camera, or by the commuter's hand. */
const movedBy = (originalEvent?: Event): MovingMap => ({
  on: (_type, listener) => {
    listener({ originalEvent });
  },
  off: () => undefined,
});

/** The app's own camera moves the map: the line stays. */
export const AppMovesTheMap: Story = {
  args: { map: movedBy() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('opening-credits')).toHaveAttribute(
      'data-shown',
    );
  },
};

/** Under a sheet at full height the line's time waits, so not even the commuter's move ends it. */
export const UnderAFullSheet: Story = {
  args: {
    map: movedBy(new Event('mousemove')),
    isDocked: true,
    cards: { open: false, snap: 'full' },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('opening-credits')).toHaveAttribute(
      'data-shown',
    );
  },
};

/** The commuter moves the map: the line fades at once. */
export const CommuterMovesTheMap: Story = {
  args: { map: movedBy(new Event('mousemove')) },
  play: async ({ canvasElement }) => {
    const line = within(canvasElement).getByTestId('opening-credits');
    await waitFor(() => expect(line).not.toHaveAttribute('data-shown'));
  },
};
