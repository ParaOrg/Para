import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TRIP_OPENS_AT } from './card-stack';
import { PlaceCard } from './place-card';
import type { Hotspot } from '../model/hotspots';
import type { NearRoute, PlaceNear } from '../search/place-near';

const route = (name: string): NearRoute => ({ routeId: name, name });

const MORAYTA: PlaceNear = {
  id: 'h1',
  icon: 'hintuan',
  name: 'Morayta',
  detail: 'Hintuan · 90 m away',
  routes: [route('Cubao – Divisoria'), route('Quiapo – Fairview')],
};
const LERMA: PlaceNear = {
  id: 'h2',
  icon: 'hintuan',
  name: 'Lerma',
  detail: 'Hintuan · 240 m away',
  routes: [route('Blumentritt – Quiapo')],
};
const LEGARDA: PlaceNear = {
  id: 'h3',
  icon: 'station',
  name: 'Legarda',
  detail: 'LRT-2 station · 510 m away',
  routes: [route('Antipolo – Recto')],
};

/**
 * The one card for any place picked in search (Figma frame 6, 5390:3253): its name, its kind and
 * area, ✕ back to the results, and the Para routes near it. A phone's sheet here; docked under the
 * search field on a wide map (Wide).
 */
const meta = {
  title: 'Features/Routes/PlaceCard',
  component: PlaceCard,
  parameters: { layout: 'fullscreen' },
  args: {
    name: 'Far Eastern University',
    detail: 'University · Sampaloc, Manila',
    near: [MORAYTA, LERMA, LEGARDA],
    onGoHere: fn(),
    onRoute: fn(),
    onBack: fn(),
    onFocusCard: fn(),
    height: { snap: TRIP_OPENS_AT, onSnap: fn() },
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
} satisfies Meta<typeof PlaceCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A landmark with three hintuans near, nearest first. The card takes the focus as it opens; Tab
 * goes to ✕, "Go here" and then each route, a route opens its cards, and ✕ goes back.
 */
export const LandmarkWithThreeNear: Story = {
  play: async ({ args, canvasElement }) => {
    const card = within(within(canvasElement).getByRole('dialog', { name: args.name }));
    await expect(card.getByRole('heading', { level: 2, name: args.name })).toBeVisible();
    await expect(card.getAllByRole('listitem')).toHaveLength(3);
    const back = card.getByRole('button', { name: 'Back to Results' });
    const goHere = card.getByRole('button', { name: 'Go here' });
    const first = card.getByRole('button', { name: 'Cubao – Divisoria' });
    back.focus();
    await userEvent.tab();
    await expect(goHere).toHaveFocus();
    await userEvent.click(goHere);
    await expect(args.onGoHere).toHaveBeenCalledOnce();
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await userEvent.click(first);
    await expect(args.onRoute).toHaveBeenCalledWith(MORAYTA.routes[0]);
    await userEvent.click(back);
    await expect(args.onBack).toHaveBeenCalledWith(false);
    // From the keyboard, the focus goes to the field, not to the row.
    back.focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onBack).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard('{Escape}');
    await expect(args.onBack).toHaveBeenCalledTimes(3);
    await expect(args.onBack).toHaveBeenLastCalledWith(true);
  },
};

/** A hintuan: its own routes first, with no distance to itself. */
export const Hintuan: Story = {
  args: {
    name: 'Morayta',
    detail: 'Hintuan · Sampaloc, Manila',
    near: [{ ...MORAYTA, detail: 'Hintuan' }, LERMA],
  },
};

const LEGARDA_STATION: Hotspot = {
  id: 'h3',
  name: 'LRT-2 Legarda Station',
  informal: 'Legarda',
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [120.9925, 14.6009] },
  area: null,
  note: null,
  createdAt: '2026-12-23T00:00:00Z',
  line: 'LRT-2',
  entryPoints: [
    { bound: 'Eastbound', at: [120.993, 14.6005] },
    { bound: 'Westbound', at: [120.993, 14.6013] },
  ],
};

/** A station with its entrances marked: every one, whichever way, over the routes near. */
export const StationWithEntrances: Story = {
  args: {
    name: 'Legarda',
    detail: 'LRT-2 station · Sampaloc, Manila',
    stations: [LEGARDA_STATION],
    near: [{ ...LEGARDA, detail: 'LRT-2 station' }, LERMA],
  },
  play: async ({ canvasElement }) => {
    const list = await within(canvasElement).findByRole('region', {
      name: 'Entrances at Legarda',
    });
    await expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await expect(list).toHaveTextContent('Eastbound entrance, about 70 m south-east');
    await expect(within(canvasElement).getByText('Routes near here')).toBeVisible();
  },
};

/** A street, looked at from every point along it. */
export const Street: Story = {
  args: { name: 'España Boulevard', detail: 'Street · Sampaloc, Manila' },
};

/** A barangay with no hintuan inside it: those near its edge, each with its distance from it. */
export const Barangay: Story = {
  args: {
    name: 'Forbes Park',
    detail: 'Barangay · Makati',
    near: [
      { ...LERMA, icon: 'terminal', name: 'Buendia', detail: 'Terminal · 80 m from its edge' },
      { ...LEGARDA, name: 'Ayala', detail: 'Carousel station · 550 m from its edge' },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Terminal · 80 m from its edge')).toBeVisible();
  },
};

/** A city: every hintuan inside its outline, by name, with no distance. The list scrolls. */
export const City: Story = {
  args: {
    name: 'Manila',
    detail: 'City',
    near: Array.from({ length: 80 }, (_, index) => ({
      ...MORAYTA,
      id: `inside-${index}`,
      name: `Hintuan ${String(index + 1).padStart(2, '0')}`,
      detail: 'Hintuan',
    })),
  },
  play: async ({ canvasElement }) => {
    const card = within(within(canvasElement).getByRole('dialog', { name: 'Manila' }));
    await expect(card.getAllByRole('listitem')).toHaveLength(80);
    await expect(card.queryByText(/away|edge/)).toBeNull();
  },
};

/** No hintuan within 600 m with a route on Para. */
export const NoneNear: Story = {
  args: { near: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No Para routes near here yet')).toBeVisible();
  },
};

/** A street whose landmark file didn't load: not "none", but that it couldn't, and Try again. */
export const StreetFileFailed: Story = {
  args: { name: 'España Boulevard', detail: 'Street', near: [], onRetry: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('No Para routes near here yet')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

/** The map's own routes still on their way: nothing is said of them yet, and no "Go here". */
export const RoutesNotInYet: Story = {
  args: { near: null, onGoHere: undefined },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Routes near here')).toBeNull();
  },
};

/** A long name goes on to a second line, whole; the ✕ stays at the top. */
export const LongName: Story = {
  args: { name: 'Polytechnic University of the Philippines Sta. Mesa Main Campus Gate 2' },
};

/** Many routes at one hintuan: their names wrap under it. */
export const LongRouteLists: Story = {
  args: {
    near: [
      {
        ...MORAYTA,
        routes: [
          'Cubao – Divisoria',
          'Fairview – Baclaran via Commonwealth and Quiapo',
          'Novaliches – Quiapo',
          'Parañaque Integrated Terminal Exchange – San Jose del Monte via España',
          'Project 6 – Quiapo',
          'SM Fairview – Quiapo',
        ].map(route),
      },
      { ...LERMA, name: 'Polytechnic University of the Philippines Sta. Mesa Gate 2' },
    ],
  },
};

/** On a wide map, docked: no grabber. */
export const Wide: Story = { parameters: { isWide: true } };
