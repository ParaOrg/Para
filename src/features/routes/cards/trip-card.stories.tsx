import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { Snap } from '@/shared/ui/sheet-gesture';

import { TripCard } from './trip-card';
import { prefetchTripDetail } from './trip-detail';
import type { Hotspot } from '../model/hotspots';
import type { Direction, TransportMode } from '../model/routes';
import type { TimelineRow } from '../model/timeline';
import type { TripSpan, TripTimeline } from '../model/trip-timeline';

/** Sample data only, shaped like the map file's rows. Not read from Supabase. */
const direction = (
  routeId: string,
  head: string,
  tail: string,
  {
    reversed = false,
    drawn = true,
    mode = 'jeepney',
    routeCode = null,
    metres = 12_800,
  }: {
    reversed?: boolean;
    drawn?: boolean;
    mode?: TransportMode;
    routeCode?: string | null;
    metres?: number;
  } = {},
): Direction => ({
  id: `${routeId}-${reversed ? 'back' : 'out'}`,
  routeId,
  name: reversed ? `${tail} → ${head}` : `${head} → ${tail}`,
  originTerminal: null,
  destinationTerminal: null,
  shape: drawn
    ? {
        type: 'LineString',
        coordinates: [
          [121.04, 14.74],
          [121.05, 14.75],
        ],
      }
    : null,
  metres,
  reversed,
  confidence: 'drawn',
  route: {
    id: routeId,
    signboard: null,
    longName: null,
    mode,
    fareNote: null,
    // Every sample route starts at Tala, so "Other routes" can find them.
    headHotspotId: `${head}-hotspot`,
    tailHotspotId: `${tail}-hotspot`,
    via: null,
    name: `${head} – ${tail}`,
    routeCode,
  },
});

const row = (label: string, kind: TimelineRow['kind'] = 'hintuan'): TimelineRow => ({
  id: label.toLowerCase().replace(/\W+/g, '-'),
  label,
  kind,
});

/** A ride from the line's start to its end: the whole ride is the direction's own `metres`. */
const WHOLE_LINE: TripSpan = { fromM: 0, toM: 0, lineM: 0 };

const timelineOf = (from: string, to: string, between: readonly string[]): TripTimeline => ({
  from: row(from, 'terminal'),
  to: row(to, 'terminal'),
  between: between.map((label) => row(label)),
  before: [],
  after: [],
  span: WHOLE_LINE,
});

const talaToNovaliches = direction('nova', 'Tala', 'Novaliches');
const novalichesToTala = direction('nova', 'Tala', 'Novaliches', { reversed: true });
const talaToFairview = direction('sm', 'Tala', 'SM Fairview', { metres: 9_400 });
const talaTimeline = timelineOf('Tala', 'Novaliches', [
  'Barracks',
  'Malaria',
  'Pangarap',
  'Amparo',
  'Fatima',
  'Lagro',
  'SM Fairview',
  'Bistek',
]);

/** Keeps the sheet's height as the public map does: the list behind the trip shares it. */
function Keeping(props: ComponentProps<typeof TripCard>) {
  const [snap, setSnap] = useState<Snap>(props.height.snap);
  return (
    <TripCard
      {...props}
      height={{
        snap,
        onSnap: (next) => {
          props.height.onSnap(next);
          setSnap(next);
        },
      }}
    />
  );
}

/** Fetches a trip's body before a story draws (TripDetail). */
const loadTripBody = async () => {
  await prefetchTripDetail();
  return {};
};

const meta = {
  title: 'Features/Routes/TripCard',
  component: TripCard,
  render: (args) => <Keeping {...args} />,
  // The trip's body fetched first, as the map's settling has it fetched before a trip opens.
  loaders: [loadTripBody],
  // A map-sized box, marked @container as the apps' roots are: the trip docks
  // along its bottom on a phone, and sits in the top-left corner from 1024
  // wide, as this box is. The `phone` parameter shrinks it to a handset.
  decorators: [
    (Story, ctx) => (
      <div
        className={
          ctx.parameters.phone
            ? '@container relative h-[852px] w-[393px] overflow-clip bg-surface-quaternary'
            : '@container relative h-[40rem] w-[1024px] overflow-clip bg-surface-quaternary'
        }
      >
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen', phone: true },
  args: {
    direction: talaToNovaliches,
    directions: [talaToNovaliches, novalichesToTala],
    hotspots: [],
    timeline: talaTimeline,
    livery: 'jeep',
    onSwitch: fn(),
    onClose: fn(),
    picked: null,
    pickedMetres: undefined,
    pickedCode: null,
    onPick: fn(),
    onEnd: fn(),
    endPicked: null,
    dockRef: fn(),
    height: { snap: 0.55, onSnap: fn() },
  },
} satisfies Meta<typeof TripCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A jeep's trip, opened from the list: its ends, its length, and the pesos its metres come to today. */
export const Jeepney: Story = {};

/** Raised to full height: every hintuan on the way in sight. */
export const JeepneyFull: Story = { args: { height: { snap: 'full', onSnap: fn() } } };

/** ⇅ on the ends card turns it round: the way back is drawn, so the card asks for that direction. */
export const TurnsRound: Story = {
  play: async ({ args, canvasElement }) => {
    const turn = within(canvasElement).getByTestId('trip-ends-switch');
    await userEvent.click(turn);
    turn.blur();
    await expect(args.onSwitch).toHaveBeenCalledWith(novalichesToTala);
  },
};

/** Turned round: the way back, in the colour it opened in. */
export const TheWayBack: Story = {
  args: {
    direction: novalichesToTala,
    timeline: timelineOf('Novaliches', 'Tala', talaTimeline.between.map((r) => r.label).reverse()),
  },
};

/** The way back still a slot: ⇅ rests disabled, and a tap asks for nothing. */
export const NoWayBack: Story = {
  args: { directions: [talaToNovaliches, { ...novalichesToTala, shape: null }] },
  play: async ({ args, canvasElement }) => {
    const turn = within(canvasElement).getByTestId('trip-ends-switch');
    await expect(turn).toBeDisabled();
    await userEvent.click(turn);
    await expect(args.onSwitch).not.toHaveBeenCalled();
  },
};

/** In the studio, the way back still a slot: ⇅ is open, and a tap starts drawing it. */
export const DrawTheWayBack: Story = {
  args: {
    directions: [talaToNovaliches, { ...novalichesToTala, shape: null }],
    onDrawOtherWay: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const turn = within(canvasElement).getByTestId('trip-ends-switch');
    await expect(turn).toBeEnabled();
    await userEvent.click(turn);
    await expect(args.onDrawOtherWay).toHaveBeenCalled();
    await expect(args.onSwitch).not.toHaveBeenCalled();
  },
};

/** A hintuan picked: its pill prices the ride from Tala to there. */
export const PickedHintuan: Story = {
  args: { picked: 'amparo', pickedMetres: 7_300, height: { snap: 'full', onSnap: fn() } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amparo = canvasElement.querySelector(
      '[data-testid="trip-hintuan"][data-hintuan="amparo"]',
    );
    await expect(amparo?.getAttribute('data-state')).toBe('selected');
    await expect(amparo?.querySelector('[data-part="end"]')).toBeTruthy();
    await expect(canvas.getByTestId('trip-hintuan-fare')).toBeVisible();
  },
};

/** The far end's row picked: the whole ride, that end on the map. */
export const EndPicked: Story = { args: { endPicked: 'to' } };

/** Another route leaves from the same place: "View 1 more destination" opens it, and a tap opens its trip in this one's place. */
export const OtherRoutes: Story = {
  args: {
    directions: [talaToNovaliches, novalichesToTala, talaToFairview],
    onOtherRoute: fn(),
    height: { snap: 'full', onSnap: fn() },
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId('trip-more-routes'));
    const other = within(canvasElement).getByTestId('trip-other-route');
    await userEvent.click(other);
    other.blur();
    await expect(args.onOtherRoute).toHaveBeenCalledWith(talaToFairview);
  },
};

/** A train: priced by its stations, not its metres, in its line's colours; its line in the Transport mode tile (LRT Line 1) and its bound in the Direction row (Southbound); the picked station's code in its pill. */
export const Train: Story = {
  args: {
    direction: direction('lrt1', 'Fernando Poe Jr.', 'Baclaran', {
      mode: 'lrt',
      routeCode: 'LRT-1',
    }),
    directions: [],
    timeline: timelineOf('Fernando Poe Jr.', 'Baclaran', [
      'Balintawak',
      'Monumento',
      'Carriedo',
      'EDSA',
    ]),
    livery: 'light-rail-way-one',
    picked: 'carriedo',
    pickedCode: 'CAR',
    height: { snap: 'full', onSnap: fn() },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('trip-mode')).toHaveTextContent('LRT Line 1');
    await expect(canvas.getByTestId('trip-bound')).toHaveTextContent('Southbound');
    await expect(canvas.getByTestId('trip-hintuan-fare')).toHaveTextContent('CAR');
  },
};

/** A station of the MRT-3 with an entrance each way and one for both. */
const marked = (name: string): Hotspot => ({
  id: `${name}-hotspot`,
  name: `MRT-3 ${name} Station`,
  informal: name,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.05, 14.6] },
  area: null,
  note: null,
  createdAt: '2026-12-23T00:00:00Z',
  line: 'MRT-3',
  entryPoints: [
    { bound: 'Northbound', at: [121.0505, 14.6] },
    { bound: 'Southbound', at: [121.0495, 14.6] },
    { bound: 'Both', at: [121.05, 14.6004] },
  ],
});

/**
 * A train whose stations have entrances: over the stops, those for its way and for both at its
 * Start and its End, and the rest of its line's for a screen reader.
 */
export const StationEntrances: Story = {
  args: {
    direction: direction('mrt3', 'Taft Avenue', 'North Avenue', {
      mode: 'mrt',
      routeCode: 'MRT-3',
    }),
    directions: [],
    hotspots: [marked('North Avenue'), marked('Cubao'), marked('Taft Avenue')],
    timeline: timelineOf('Taft Avenue', 'North Avenue', ['Cubao']),
    livery: 'metro-rail-way-three',
    height: { snap: 'full', onSnap: fn() },
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    const start = await card.findByRole('region', { name: 'Entrances at Taft Avenue' });
    await expect(start).toHaveTextContent('Northbound entrance, about 50 m east');
    await expect(start).toHaveTextContent('Entrance for both ways, about 40 m north');
    await expect(start).not.toHaveTextContent('Southbound');
    await expect(card.getByRole('region', { name: 'Entrances at North Avenue' })).toBeVisible();
    const between = card.getByRole('list', { name: 'Entrances at the other stations' });
    await expect(between).toHaveTextContent('Cubao: Northbound entrance, about 50 m east');
    await expect(between.parentElement).toHaveClass('sr-only');
    const stops = await card.findByTestId('trip');
    await expect(start.compareDocumentPosition(stops)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    start.scrollIntoView();
  },
};

/** The same train opened from Routes near: where the commuter boards it, in place of its Start. */
export const StationEntrancesWhereBoarded: Story = {
  args: { ...StationEntrances.args, boardAt: 'Cubao-hotspot' },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    const board = await card.findByRole('region', { name: 'Entrances at Cubao' });
    await expect(board).toHaveTextContent('Northbound entrance, about 50 m east');
    await expect(card.getByRole('region', { name: 'Entrances at North Avenue' })).toBeVisible();
    await expect(card.queryByRole('region', { name: 'Entrances at Taft Avenue' })).toBeNull();
    const others = card.getByRole('list', { name: 'Entrances at the other stations' });
    await expect(others).toHaveTextContent('Taft Avenue: Northbound entrance');
    board.scrollIntoView();
  },
};

/** MRT-3 Northbound: the line in the Transport mode tile, its bound in the Direction row. */
export const TrainMrt3: Story = {
  args: {
    direction: direction('mrt3', 'Taft Avenue', 'North Avenue', {
      mode: 'mrt',
      routeCode: 'MRT-3',
    }),
    directions: [],
    timeline: timelineOf('Taft Avenue', 'North Avenue', ['Magallanes', 'Ayala', 'Cubao']),
    livery: 'metro-rail-way-three',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('trip-mode')).toHaveTextContent('MRT Line 3');
    await expect(canvas.getByTestId('trip-bound')).toHaveTextContent('Northbound');
  },
};

/**
 * A train whose end the line's table does not know: no bound, so no Direction row,
 * and the way word falls back to Vice Versa, as over a mixed list (wayWord). TODO: what
 * it should say for a train with no known bound is not designed yet.
 */
export const TrainNoBound: Story = {
  args: {
    direction: direction('lrt1x', 'Fernando Poe Jr.', 'Nowhere', {
      mode: 'lrt',
      routeCode: 'LRT-1',
    }),
    directions: [],
    timeline: timelineOf('Fernando Poe Jr.', 'Nowhere', ['Balintawak', 'Monumento']),
    livery: 'light-rail-way-one',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('trip-mode').textContent).toBe('LRT Line 1');
    await expect(canvas.queryByTestId('trip-bound')).toBeNull();
  },
};

/** The ferry: free, with the line's own words under the stops. */
export const Ferry: Story = {
  args: {
    direction: direction('prfs', 'Escolta', 'Guadalupe', { mode: 'ferry', routeCode: 'PRFS' }),
    directions: [],
    timeline: timelineOf('Escolta', 'Guadalupe', ['Lawton', 'PUP', 'Lambingan', 'Valenzuela']),
    livery: 'ferry',
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('trip-note')).toHaveTextContent('MMDA');
  },
};

/**
 * A sample board, not a real one: a picture standing in for the SVG files the studio uploads, so
 * its colours are the picture's, not the page's.
 */
const sampleBoard = (name: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="98" height="40" viewBox="0 0 98 40"><rect width="98" height="40" fill="black"/>` +
      `<text x="49" y="25" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="12" fill="yellow">${name}</text></svg>`,
  );

/** The direction's boards, by file name: `signboardUrl` says where each is read (the studio's bucket here; the published map's folder by default). */
export const Signboards: Story = {
  args: {
    direction: { ...talaToNovaliches, signboards: ['NOVA', 'TALA'] },
    signboardUrl: sampleBoard,
  },
  play: async ({ canvasElement }) => {
    const boards = within(canvasElement).getAllByTestId('trip-signboard');
    await expect(boards).toHaveLength(2);
    await expect(boards[0]).toHaveAttribute('src', sampleBoard('NOVA'));
  },
};

/** No fare rule prices this mode: the fare tile has nothing to say. */
export const Unpriced: Story = {
  args: {
    direction: direction('trike', 'Tala', 'Bagong Silang', { mode: 'tricycle', metres: 2_100 }),
    directions: [],
  },
};

/** No hintuans along the way yet: only its two ends. */
export const NoHintuans: Story = { args: { timeline: timelineOf('Tala', 'Novaliches', []) } };

/** The studio's: its facts and its Edit, Extend and Delete at the foot (`extras`). */
export const StudioExtras: Story = {
  args: {
    extras: (
      <p className="px-4 py-3 text-sm text-content-secondary">
        Drawn 2026-09-28 · 42 points · Edit, Extend and Delete sit here
      </p>
    ),
  },
};

/** Thirty hintuans and long place names: the body scrolls, and the names wrap. */
export const LongContent: Story = {
  args: {
    direction: direction(
      'long',
      'Fairview Teraccess Transport Terminal',
      'Novaliches (Bayan) via Zabarte',
    ),
    directions: [],
    timeline: timelineOf(
      'Fairview Teraccess Transport Terminal',
      'Novaliches (Bayan) via Zabarte',
      Array.from({ length: 30 }, (_, i) => `Hintuan ${i + 1}`),
    ),
    height: { snap: 'full', onSnap: fn() },
  },
};

/** A wide map: the trip in the top-left corner, 384 wide, as the list was. */
export const Wide: Story = { parameters: { phone: false } };

const ikotBase = direction('ikot', 'UP', 'UP', { metres: 5_200 });
const ikot: Direction = {
  ...ikotBase,
  id: 'ikot-out',
  name: 'UP – Ikot',
  route: ikotBase.route && {
    ...ikotBase.route,
    signboard: 'UP – Ikot',
    headHotspotId: null,
    tailHotspotId: null,
    name: 'UP – Ikot',
    isLoop: true,
  },
};
const ikotTimeline: TripTimeline = {
  from: row('Oblation'),
  to: row('Oblation'),
  between: ['Palma Hall', 'Quezon Hall', 'Sunken Garden', 'Engineering'].map((l) => row(l)),
  before: [],
  after: [],
  span: WHOLE_LINE,
};

/**
 * A loop's trip (UP – Ikot): the tip at the top and again at the bottom, the tiles the whole
 * loop's, and no way to turn. Its name is the sheet's, for a screen reader.
 */
export const Loop: Story = {
  args: { direction: ikot, directions: [ikot], timeline: ikotTimeline, livery: 'bus' },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.queryByTestId('trip-ends-switch')).toBeNull();
    await expect(
      card.getByRole('heading', { level: 2, name: 'UP – Ikot (Ikot)' }),
    ).toBeInTheDocument();
  },
};

/** A loop with no name of its own: the sheet is named by its tip, Oblation (Ikot). */
export const LoopNoName: Story = {
  args: { ...Loop.args, direction: { ...ikot, name: null } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', { level: 2, name: 'Oblation (Ikot)' }),
    ).toBeInTheDocument();
  },
};

/** A hintuan picked on the loop: the ride from the tip forward to it. */
export const LoopPicked: Story = {
  args: {
    direction: ikot,
    directions: [ikot],
    timeline: ikotTimeline,
    livery: 'bus',
    picked: 'quezon-hall',
    pickedMetres: 2_100,
  },
};
