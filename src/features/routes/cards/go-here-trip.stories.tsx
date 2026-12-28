import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { GoHereWay } from './go-here-steps';
import { EIGHT_WAYS, LONG_WAY } from './go-here-story-data';
import { STORY_FROM, STORY_PLACE } from './go-here-story-page';
import { GoHereTrip } from './go-here-trip';
import { optionTitle } from './option-words';
import { ROUTE_SHEET_SHAPE } from './route-sheet-shape';
import { oneRideOptions, type OneRideOption } from '../model/one-ride-options';

const [JEEP, BUS, TRAIN] = oneRideOptions(STORY_FROM, STORY_PLACE.at, EIGHT_WAYS.index).options;
const [LONG] = oneRideOptions(STORY_FROM, STORY_PLACE.at, LONG_WAY.index).options;

/** A hintuan of this name ridden past on the way. */
const passing = (option: OneRideOption, name: string): OneRideOption => ({
  ...option,
  lastPassed: { ...option.getOffAt, id: `${option.getOffAt.id}-before`, name },
});

const wayOf = (option: OneRideOption): GoHereWay => ({
  option,
  picks: { startId: option.boardAt.id, pickedId: option.getOffAt.id, endPicked: null },
  title: optionTitle(option.direction),
  start: STORY_FROM,
  end: STORY_PLACE.at,
  endName: STORY_PLACE.name,
});

const LONG_NAME = 'Polytechnic University of the Philippines Sta. Mesa Gate 2';

/**
 * A way of Go here's opened (Figma frame 11, 5392:3705): the ride, its signboard and fare, and the
 * three steps there. A phone's sheet here, as it opens: its whole card in sight; docked on a wide map
 * (Wide). Its marks on the map are GoHereWayMap's. Sample routes, not the map.
 */
const meta = {
  title: 'Features/Routes/GoHereTrip',
  component: GoHereTrip,
  parameters: { layout: 'fullscreen' },
  args: {
    way: wayOf(passing(JEEP, 'Lacson Ave')),
    streetWalks: {},
    stops: { hotspots: EIGHT_WAYS.index.hotspots, hotspotsAlong: EIGHT_WAYS.hotspotsAlong },
    loadLine: EIGHT_WAYS.loadLine,
    isDiscounted: false,
    sheet: { shape: { ...ROUTE_SHEET_SHAPE, isMaxFull: false, stripPx: 84 }, closesOnPull: false },
    height: { snap: 'full', onSnap: fn() },
    onBack: fn(),
    onReplan: fn(),
    onClose: fn(),
    onShown: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <div
        data-dock-host
        className={`@container relative overflow-clip bg-surface-secondary ${parameters.isShort ? 'h-90' : 'h-[852px]'} ${parameters.isWide ? 'w-280' : 'w-98.25'}`}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoHereTrip>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Three steps in a list, the walks said in words, and the fare its row had. ✕ closes Go here;
 * "Other routes for this ride" goes back to its list, as Escape does, and "Re-plan from here"
 * makes it again.
 */
export const JeepTrip: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('dialog', { name: 'Jeep · Cubao to Divisoria' })).toBeVisible();
    const steps = canvas.getAllByRole('listitem').map((step) => step.innerText.split(/\n+/));
    await expect(steps).toEqual([
      ['Walk to Aurora Blvd – Cubao', 'About 180 m in a straight line'],
      ['Ride to España Blvd – UST', 'Get off at the hintuan after Lacson Ave'],
      ['Walk to UST España', 'About 90 m in a straight line'],
    ]);
    await waitFor(() =>
      expect(canvas.getByText(/^Signboard: CUBAO – DIVISORIA via España · ₱\d+/)).toBeVisible(),
    );
    await expect(canvas.getByRole('link', { name: 'Open in your maps app' })).toHaveAttribute(
      'href',
      expect.stringContaining('openstreetmap.org'),
    );
    await expect(args.onShown).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Close Go here' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Other routes for this ride' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Re-plan from here' }));
    await expect(args.onReplan).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Escape}');
    await expect(args.onBack).toHaveBeenCalledTimes(2);
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** Where the sheet's top rests on the map, and where its last row ends. */
const placedOf = (canvasElement: HTMLElement) => {
  const sheet = within(canvasElement).getByRole('dialog');
  const map = sheet.closest('[data-dock-host]')?.getBoundingClientRect();
  const last = within(sheet).getByTestId('go-here-trip').lastElementChild;
  return {
    topPx: sheet.getBoundingClientRect().top - (map?.top ?? 0),
    lastPx: (last?.getBoundingClientRect().bottom ?? Infinity) - (map?.top ?? 0),
    mapPx: map?.height ?? 0,
  };
};

/** It opens as tall as it is, its last row in sight, and the map with the ride in sight over it. */
export const WholeCard: Story = {
  play: async ({ canvasElement }) => {
    // Waited for together: a fare that comes late adds a line, and the sheet glides up to hold it.
    await waitFor(() => {
      const { topPx, lastPx, mapPx } = placedOf(canvasElement);
      expect(topPx).toBeGreaterThan(852 / 3);
      expect(lastPx).toBeLessThanOrEqual(mapPx);
    });
  },
};

/** A phone on its side has no room for it all: it scrolls, a strip of map kept over it. */
export const ShortMap: Story = {
  parameters: { isShort: true },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(placedOf(canvasElement).topPx).toBeCloseTo(84, 0));
  },
};

/** A train's: no signboard to look for, only its fare. */
export const TrainTrip: Story = {
  args: { way: wayOf(passing(TRAIN, 'Pureza')) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText(/^₱\d+/)).toBeVisible());
    await expect(canvas.queryByText(/Signboard/)).toBeNull();
    await expect(canvas.getByText('Get off at the station after Pureza')).toBeVisible();
  },
};

/** The next hintuan is where to get off: nothing to say it comes after. */
export const NoHintuanBetween: Story = {
  args: { way: wayOf(JEEP) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Ride to España Blvd – UST')).toBeVisible();
    await expect(canvas.queryByText(/Get off at/)).toBeNull();
  },
};

/** The walk to board found along the streets, said by its own length; the other still straight. */
export const WalkAlongStreets: Story = {
  args: {
    streetWalks: { 'to-board': { coordinates: [], metres: 236, straightBecause: null } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('3 min walk · 240 m')).toBeVisible();
    await expect(canvas.getByText('About 90 m in a straight line')).toBeVisible();
  },
};

/** Every long name wraps; none is cut. */
export const LongNames: Story = {
  args: {
    way: {
      ...wayOf(passing(LONG, 'Commonwealth Avenue corner Tandang Sora Avenue')),
      endName: LONG_NAME,
    },
    stops: { hotspots: LONG_WAY.index.hotspots, hotspotsAlong: LONG_WAY.hotspotsAlong },
    loadLine: LONG_WAY.loadLine,
  },
};

/** Para has neither a signboard's text nor a fare rule for this bus: no line under its name. */
export const NoSignboard: Story = {
  args: { way: wayOf(passing(BUS, 'Banawe')), loadLine: fn(EIGHT_WAYS.loadLine) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // Its line read, and time for a fare it should not have to be drawn.
    await waitFor(() => expect(args.loadLine).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(canvas.getByRole('heading', { name: 'Bus · Fairview to Quiapo' })).toBeVisible();
    await expect(canvas.queryByText(/Signboard|₱/)).toBeNull();
  },
};

/** The way back, ⇅ on the list: it ends where the commuter was, so it is not planned again from here. */
export const Swapped: Story = {
  args: {
    way: { ...wayOf(passing(JEEP, 'Lacson Ave')), endName: 'your location' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Walk to your location')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Other routes for this ride' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Re-plan from here' })).toBeVisible();
  },
};

/** Off at a terminal: T before the ride, as on the terminal's own card. */
export const ToATerminal: Story = {
  args: {
    way: wayOf({
      ...passing(JEEP, 'Lacson Ave'),
      getOffAt: { ...JEEP.getOffAt, name: 'Divisoria Terminal', kind: 'terminal' },
    }),
  },
};

/** The full line not read, or not yet: the fare left out, never a guess. */
export const NoFare: Story = {
  args: { loadLine: () => Promise.reject(new Error('offline')) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Signboard: CUBAO – DIVISORIA via España')).toBeVisible();
  },
};

/** On a wide map, docked: no grabber. */
export const Wide: Story = { parameters: { isWide: true } };
