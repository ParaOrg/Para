import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { GoHereSheet } from './go-here-sheet';
import { EIGHT_WAYS, FAR_WAYS, LONG_WAY, NO_WAYS } from './go-here-story-data';
import { STORY_FROM, STORY_PLACE } from './go-here-story-page';

const onOpenTrip = fn();
const NEVER = new Promise<never>(() => undefined);

/**
 * "Go here" on a place's card (Figma frames 8, 8b and 10): every way there on one ride, from where
 * the commuter is, over the map. A phone's sheet here, raised as the page raises it; docked on a
 * wide map (Wide). Sample routes, not the map.
 */
const meta = {
  title: 'Features/Routes/GoHereSheet',
  component: GoHereSheet,
  parameters: { layout: 'fullscreen' },
  args: {
    place: STORY_PLACE,
    from: STORY_FROM,
    page: { ...EIGHT_WAYS, onOpenTrip },
    isHidden: false,
    onClose: fn(),
    height: { snap: 0.89, onSnap: fn() },
  },
  decorators: [
    (Story, { parameters }) => (
      <div
        data-dock-host
        className={`@container relative h-[852px] overflow-clip bg-surface-secondary ${parameters.isWide ? 'w-280' : 'w-98.25'}`}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoHereSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

const sheetOf = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole('dialog', { name: 'Go here' }));

/** Five of eight ways, least walking first; More ways shows the rest, the focus on the first. */
export const FiveAndMoreWays: Story = {
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await waitFor(() => expect(sheet.getByRole('heading', { name: 'Go here' })).toHaveFocus());
    const more = await sheet.findByRole('button', { name: 'More ways (3)' });
    await expect(sheet.getAllByRole('listitem')).toHaveLength(5);
    await expect(sheet.getByRole('status')).toHaveTextContent('8 ways');
    const first = sheet.getByRole('button', { name: /^Jeep · Cubao to Divisoria/ });
    await waitFor(() => expect(first).toHaveTextContent(/₱\d+/));
    await userEvent.click(more);
    await expect(sheet.getAllByRole('listitem')).toHaveLength(8);
    await expect(sheet.queryByRole('button', { name: /More ways/ })).toBeNull();
    await expect(sheet.getByRole('button', { name: /^Jeep · Cubao to Lawton/ })).toHaveFocus();
    await userEvent.click(first);
    await expect(onOpenTrip).toHaveBeenCalledWith(EIGHT_WAYS.index.directions[0], {
      startId: 'cubao-divisoria-board',
      pickedId: 'cubao-divisoria-off',
      endPicked: null,
    });
  },
};

/** ⇅: the ride back is asked for, and these rides, one way each, have none. */
export const Swapped: Story = {
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: 'Swap start and destination' }));
    const names = sheet.getAllByRole('definition').map((name) => name.textContent);
    await expect(names).toEqual(['UST España', 'Your location']);
    await expect(sheet.getByText(/no single ride from UST España to here/)).toBeVisible();
  },
};

/** Nothing within 600 m of both ends: longer walks, and a note that says so. */
export const Widened: Story = {
  args: { page: { ...FAR_WAYS, onOpenTrip } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(
      await sheet.findByText('No ride within 600 m. Showing walks up to 1 km.'),
    ).toBeVisible();
    await expect(sheet.getByRole('status')).toHaveTextContent('2 ways, walks up to 1 km');
  },
};

/** The full lines still on their way: each fare blank, never a guess. */
export const FaresLoading: Story = {
  args: { page: { ...EIGHT_WAYS, onOpenTrip, loadLine: () => NEVER } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(await sheet.findAllByRole('listitem')).toHaveLength(5);
    await expect(sheet.queryByText(/₱/)).toBeNull();
  },
};

/**
 * One full line that failed: its row has no fare, and still opens its trip. Nor has the bus's row:
 * Para has no fare rule for a bus.
 */
export const AFareFailed: Story = {
  args: {
    page: {
      ...EIGHT_WAYS,
      onOpenTrip,
      loadLine: (id) =>
        id === 'cubao-divisoria' ? Promise.reject(new Error('offline')) : EIGHT_WAYS.loadLine(id),
    },
  },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await waitFor(() => expect(sheet.getAllByText(/^₱/)).toHaveLength(3));
    const failed = sheet.getByRole('button', { name: /^Jeep · Cubao to Divisoria/ });
    await expect(failed).not.toHaveTextContent('₱');
    onOpenTrip.mockClear();
    await userEvent.click(failed);
    await expect(onOpenTrip).toHaveBeenCalledOnce();
  },
};

/** The commuter who picked Discounted on a trip's fare sees that fare here too. */
export const Discounted: Story = {
  args: { page: { ...EIGHT_WAYS, onOpenTrip, isDiscounted: true } },
};

/** No single ride: the Para places nearest, and one tapped is planned to instead. */
export const None: Story = {
  args: { page: { ...NO_WAYS, onOpenTrip } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(
      await sheet.findByRole('heading', { name: 'No one-ride way there yet' }),
    ).toBeVisible();
    await expect(sheet.getByRole('status')).toHaveTextContent('No one-ride way there yet');
    await expect(sheet.getAllByRole('listitem')).toHaveLength(3);
    await userEvent.click(sheet.getByRole('button', { name: /^España Blvd – UST/ }));
    await expect(sheet.getByText('España Blvd – UST')).toBeVisible();
    await expect(sheet.getByRole('heading', { name: 'Go here' })).toHaveFocus();
  },
};

/** Long names wrap in a way's words; the box cuts them. */
export const LongNames: Story = {
  args: {
    place: { ...STORY_PLACE, name: 'Polytechnic University of the Philippines Sta. Mesa Gate 2' },
    page: { ...LONG_WAY, onOpenTrip },
  },
};

/** On a wide map, docked: no grabber. */
export const Wide: Story = { parameters: { isWide: true } };
