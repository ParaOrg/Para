import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { HintuanCard } from './hintuan-card';
import type { Hotspot } from '../model/hotspots';
import type { RouteSummary, Direction } from '../model/routes';

/*
 * Sample data only, shaped like saved rows: SM Fairview as Figma draws it
 * in 3854:12690 — a terminal, Fairview Teraccess on each side of the road,
 * SM Fairview Main and its babaan — and two routes from Tala, each both ways.
 */
const route = (id: string, name: string, tail: string): RouteSummary => ({
  id,
  signboard: null,
  longName: null,
  mode: 'jeepney',
  fareNote: null,
  headHotspotId: 'tala',
  tailHotspotId: tail,
  via: null,
  name,
});

const direction = (id: string, r: RouteSummary, name: string, reversed: boolean): Direction => ({
  id,
  routeId: r.id,
  name: name,
  originTerminal: null,
  destinationTerminal: null,
  // A line, so it counts as drawn: the cards list drawn directions only.
  shape: {
    type: 'LineString',
    coordinates: [
      [121.06, 14.73],
      [121.04, 14.7],
    ],
  },
  reversed,
  confidence: 'drawn',
  route: r,
});

const fairview = route('r-fairview', 'Tala – SM Fairview', 't');
const novaliches = route('r-novaliches', 'Tala – Novaliches', 'novaliches');
const fvOut = direction('fv-out', fairview, 'Tala → SM Fairview', false);
const fvIn = direction('fv-in', fairview, 'SM Fairview → Tala', true);
const nvOut = direction('nv-out', novaliches, 'Tala → Novaliches', false);
const nvIn = direction('nv-in', novaliches, 'Novaliches → Tala', true);

const box = (
  id: string,
  name: string,
  kind: Hotspot['kind'],
  at: [number, number],
  createdAt: string,
): Hotspot => ({
  id,
  name,
  informal: 'SM Fairview',
  aliases: [],
  kind,
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt,
});

const terminal = box(
  't',
  'SM City Fairview Jeepney Terminal',
  'terminal',
  [121.061, 14.7345],
  '2026-09-12T00:00:00Z',
);
const teraccess1 = box(
  'h1',
  'Fairview Teraccess',
  'hintuan',
  [121.06, 14.734],
  '2026-09-13T00:00:00Z',
);
const main = box('h2', 'SM Fairview Main', 'hintuan', [121.062, 14.735], '2026-09-14T00:00:00Z');
const babaan = box(
  'h3',
  'SM Fairview Main Babaan',
  'hintuan',
  [121.0621, 14.7352],
  '2026-09-15T00:00:00Z',
);
// Across the road from the first, drawn later: Fairview Teraccess 2.
const teraccess2 = box(
  'h4',
  'Fairview Teraccess',
  'hintuan',
  [121.0602, 14.7342],
  '2026-09-16T00:00:00Z',
);
const hotspots = [terminal, teraccess1, main, babaan, teraccess2];

/** What stops at each box: the terminal both ways; each side of the road one way. */
const links: Record<string, string[]> = {
  t: ['fv-out', 'fv-in'],
  h1: ['fv-out', 'nv-out'],
  h4: ['fv-in', 'nv-in'],
  h2: ['fv-out'],
  h3: [],
};

/**
 * Picks another box as the public map does: that row Selected. The Selected row tapped lets it
 * go, as the map does too.
 * SWITCH selects the box the other way leaves from, as the map does with no
 * glide (public-map-app's onSwitch), not through onPickBox.
 */
function Picking(props: ComponentProps<typeof HintuanCard>) {
  const [hotspot, setHotspot] = useState(props.hotspot);
  const [deselected, setDeselected] = useState(props.deselected ?? false);
  return (
    <HintuanCard
      {...props}
      hotspot={hotspot}
      deselected={deselected}
      onDeselect={() => {
        props.onDeselect?.();
        setDeselected(true);
      }}
      routeCards={{
        ...props.routeCards,
        onSwitch: (box) => {
          props.routeCards.onSwitch?.(box);
          if (box) setHotspot(hotspots.find((s) => s.id === box) ?? hotspot);
        },
      }}
      onPickBox={(id) => {
        props.onPickBox(id);
        setDeselected(false);
        setHotspot(hotspots.find((s) => s.id === id) ?? hotspot);
      }}
    />
  );
}

const meta = {
  title: 'Features/Routes/HintuanCard',
  component: HintuanCard,
  render: (args) => <Picking {...args} />,
  // A map-sized box to sit in; `phone` shrinks it to a handset, where the
  // card is a bottom sheet.
  decorators: [
    (Story, ctx) => (
      <div
        className={
          ctx.parameters.phone
            ? '@container relative h-[800px] w-[390px] overflow-clip bg-neutral-200'
            : '@container relative h-[48rem] bg-neutral-200'
        }
      >
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    // Raised, as a commuter has them before tapping a row: at Low a tap on the boxes or the room
    // around them raises the sheet, though a RouteCard opens its trip there. The stories about the
    // sheet's heights keep their own.
    height: { snap: 0.55, onSnap: fn() },
    hotspot: terminal,
    hotspots,
    linkedDirectionIds: (id: string) => links[id] ?? [],
    directions: [fvOut, fvIn, nvOut, nvIn],
    onSelectDirection: fn(),
    routeCards: { onShown: fn(), onSwitch: fn() },
    onPickBox: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof HintuanCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const selectedRow = (canvas: HTMLElement) =>
  within(canvas)
    .getAllByTestId('card-box')
    .find((b) => b.getAttribute('aria-pressed') === 'true');

/**
 * Figma's Default: the terminal tapped, pressed in; the terminal first, then
 * the hintuans in the order drawn, the two Fairview Teraccess numbered.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const names = within(canvasElement)
      .getAllByTestId('card-box')
      .map((b) => b.textContent);
    await expect(names).toEqual([
      'SM City Fairview Jeepney Terminal',
      'Fairview Teraccess 1',
      'SM Fairview Main',
      'SM Fairview Main Babaan',
      'Fairview Teraccess 2',
    ]);
    await expect(selectedRow(canvasElement)?.textContent).toBe('SM City Fairview Jeepney Terminal');
  },
};

/** Figma's Variant2: Fairview Teraccess 2 tapped — the routes stopping there, the way back to Tala. */
export const Variant2: Story = {
  args: { hotspot: teraccess2 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('card-count').textContent).toBe(
      '2 routes pass here',
    );
  },
};

/** A tap on a row picks that box, and the routes stopping there with it. */
export const PickARow: Story = {
  args: { hotspot: teraccess1 },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('SM Fairview Main'));
    await expect(args.onPickBox).toHaveBeenCalledWith('h2');
    await expect(selectedRow(canvasElement)?.textContent).toBe('SM Fairview Main');
    await expect(canvas.getByTestId('card-count').textContent).toBe('1 route passes here');
  },
};

/**
 * The Selected row tapped again lets it go: no row Selected, and the routes
 * through every box of the place — SM Fairview Main's one becomes the place's
 * two each way, SWITCH turning them round where they stand; a tap on the row
 * picks it back. The counter counts head routes, a card each: one there,
 * Tala's to both ends, and two back.
 */
export const LetGoAndPickBack: Story = {
  args: { hotspot: main, onDeselect: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const row = () => {
      const box = canvas.getAllByTestId('card-box').find((b) => b.dataset.box === 'h2');
      if (!box) throw new Error('The card shows no row for the box h2.');
      return box;
    };
    await expect(canvas.getByTestId('card-count').textContent).toBe('1 route passes here');
    await userEvent.click(row());
    await expect(args.onDeselect).toHaveBeenCalledOnce();
    await expect(selectedRow(canvasElement)).toBeUndefined();
    await expect(args.routeCards.onShown).toHaveBeenLastCalledWith(['fv-out', 'nv-out']);
    await expect(canvas.getByTestId('card-count').textContent).toBe('1 route passes here');
    await userEvent.click(canvas.getByTestId('card-flip'));
    await expect(canvas.getByTestId('card-count').textContent).toBe('2 routes pass here');
    await expect(args.onPickBox).not.toHaveBeenCalled();
    await expect(canvas.getByTestId('card-flip').getAttribute('data-back')).toBe('true');
    await userEvent.click(row());
    await expect(args.onPickBox).toHaveBeenCalledWith('h2');
    await expect(selectedRow(canvasElement)?.textContent).toBe('SM Fairview Main');
  },
};

/** Let go, at rest: no row pressed, the routes through the whole place. */
export const LetGo: Story = { args: { hotspot: main, deselected: true } };

/** Let go, on a phone. */
export const LetGoPhone: Story = {
  args: { hotspot: main, deselected: true },
  parameters: { phone: true },
};

/**
 * SWITCH at a box passed one way only: the other way round, at the nearest
 * box of the place passed that way — across the road, Fairview Teraccess 2,
 * selected where the camera stands: onSwitch, not onPickBox's glide.
 */
export const SwitchMovesAcross: Story = {
  args: { hotspot: teraccess1 },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('card-flip'));
    await expect(args.routeCards.onSwitch).toHaveBeenCalledWith('h4');
    await expect(args.onPickBox).not.toHaveBeenCalled();
    await expect(selectedRow(canvasElement)?.textContent).toBe('Fairview Teraccess 2');
    await expect(canvas.getByTestId('card-flip').getAttribute('data-back')).toBe('true');
  },
};

/** SWITCH at a box passed both ways — the terminal — stays there. */
export const SwitchStays: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('card-flip'));
    await expect(args.onPickBox).not.toHaveBeenCalled();
    await expect(canvas.getByTestId('card-flip').getAttribute('data-back')).toBe('true');
  },
};

/** No box of the place is passed the other way round: SWITCH rests disabled. */
export const SwitchDisabled: Story = {
  args: { hotspot: teraccess1, hotspots: [teraccess1, main] },
  play: async ({ canvasElement, args }) => {
    const flip = within(canvasElement).getByTestId('card-flip');
    await expect(flip).toBeDisabled();
    await userEvent.click(flip);
    await expect(args.onPickBox).not.toHaveBeenCalled();
  },
};

/** A box no route stops at yet: its rows, and no counter. */
export const NoRoutes: Story = {
  args: { hotspot: babaan },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('card-count')).toBeNull();
  },
};

/** A place of one box: its row alone. */
export const OneBox: Story = {
  args: {
    hotspot: { ...main, informal: 'Bestlink', name: 'Bestlink' },
    hotspots: [{ ...main, informal: 'Bestlink', name: 'Bestlink' }],
  },
};

/** The LRT-2's Cubao with its entrances marked, and the place's others with none. */
const cubao: Hotspot[] = [
  {
    ...box('c1', 'LRT-2 Cubao Station', 'hintuan', [121.0526, 14.6229], '2026-09-12T00:00:00Z'),
    informal: 'Cubao',
    line: 'LRT-2',
    entryPoints: [
      { bound: 'Eastbound', at: [121.0532, 14.6229] },
      { bound: 'Both', at: [121.0526, 14.6225] },
    ],
  },
  {
    ...box('c2', 'MRT-3 Cubao Station', 'hintuan', [121.0512, 14.6194], '2026-09-13T00:00:00Z'),
    informal: 'Cubao',
    line: 'MRT-3',
  },
  { ...teraccess1, id: 'c3', name: 'Cubao Mercury', informal: 'Cubao' },
];

/**
 * A place with a station whose entrances are marked: every one, whichever way, over its rows, and
 * whichever of its boxes is Selected.
 */
export const StationWithEntrances: Story = {
  args: { hotspot: teraccess1, hotspots: cubao },
  render: (args) => <HintuanCard {...args} hotspot={cubao[2] ?? args.hotspot} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = await canvas.findByRole('region', { name: 'Entrances at Cubao' });
    await expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await expect(list).toHaveTextContent('Eastbound entrance, about 60 m east');
    await expect(list.compareDocumentPosition(canvas.getAllByTestId('card-box')[0] ?? list)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  },
};

/** On a phone: a bottom sheet, opening at Low. */
export const Phone: Story = {
  args: { hotspot: teraccess2, height: undefined },
  parameters: { phone: true },
};

/** Opened from a trip's name for the place on the map: ‹ goes back to the trip. */
export const OverATrip: Story = {
  args: { onBack: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Back' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

const ikot: Direction = {
  ...fvOut,
  id: 'ikot-out',
  routeId: 'ikot',
  name: 'UP – Ikot',
  reversed: false,
  route: fvOut.route && {
    ...fvOut.route,
    id: 'ikot',
    signboard: 'UP – Ikot',
    headHotspotId: null,
    tailHotspotId: null,
    name: 'UP – Ikot',
    isLoop: true,
  },
};

/** Only a loop passes: its card says Ikot where its way goes, and the counter has no SWITCH. */
export const OnlyALoop: Story = {
  args: {
    directions: [ikot],
    linkedDirectionIds: () => [ikot.id],
  },
};
