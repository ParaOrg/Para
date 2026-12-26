import type { Meta, StoryObj } from '@storybook/react-vite';
import { createRef } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import type { EndOfLine } from './end-row';
import { groupPlaces } from './places';
import { PointsList, type ListedEnds } from './points-list';
import { createLitPoint } from '../drawing/lit-point';
import type { PointFacts } from '../drawing/point-rows';

/** A terminal, as the studio saves one: sample data. */
const terminal = (id: string, name: string, lng: number): HotspotRow => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [lng, 14.62] },
  area: null,
  note: null,
  createdAt: '2026-12-15T00:00:00Z',
});
const CUBAO = terminal('sample-cubao', 'Araneta City Cubao Terminal', 121.05);
const KALAYAAN = terminal('sample-kalayaan', 'Kalayaan Terminal', 121.01);

const at = (box: HotspotRow, isSettled = true): EndOfLine => ({
  box,
  choice: box.name.toLowerCase(),
  isSettled,
});
const NOWHERE: EndOfLine = { box: undefined, choice: '', isSettled: false };

const ends = (start: EndOfLine, end: EndOfLine, isEndReached: boolean): ListedEnds => ({
  start,
  end,
  isEndReached,
  isFromTail: false,
  places: groupPlaces([CUBAO, KALAYAAN]),
  startSelect: createRef<HTMLSelectElement>(),
  endSelect: createRef<HTMLSelectElement>(),
  pickChoice: fn(),
});

const STREETS = [
  'General Aguinaldo Avenue',
  'Aurora Boulevard, corner EDSA',
  'Aurora Boulevard',
  'Aurora Boulevard, corner Betty Go-Belmonte',
  'Aurora Boulevard',
  'Kalayaan Avenue',
];

/** `count` points, 700 m apart, the last of them B when the line has reached it. */
const points = (count: number, isEndReached: boolean): PointFacts[] =>
  Array.from({ length: count }, (_, index) => {
    const metres = index * 700;
    const isLast = isEndReached && index === count - 1;
    return {
      index,
      label: index === 0 ? 'A' : isLast ? 'B' : index + 1,
      number: index + 1,
      name: STREETS[index % STREETS.length],
      metres,
      distance: metres === 0 ? '0 km' : `${(metres / 1000).toFixed(1)} km`,
    };
  });

const meta = {
  title: 'Features/Studio/PointsList',
  component: PointsList,
  parameters: { layout: 'padded' },
  // The sidebar's own width, inside its padding (Figma 5448:3118).
  decorators: [
    (Story) => (
      <div className="w-96 bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  args: {
    points: points(6, false),
    ends: ends(at(CUBAO), NOWHERE, false),
    selected: [],
    isLocked: false,
    lit: createLitPoint(),
    onPick: fn(),
  },
} satisfies Meta<typeof PointsList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Still being drawn (1a): B says where it ends, and has no distance yet. */
export const Drawing: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('combobox', { name: 'Origin' })).toHaveDisplayValue(
      'Araneta City Cubao Terminal',
    );
    await expect(canvas.getByRole('combobox', { name: 'Destination' })).toHaveDisplayValue(
      'Where it ends',
    );
    await userEvent.click(canvas.getByRole('button', { name: /^Point 3: Aurora Boulevard/ }));
    await expect(args.onPick).toHaveBeenLastCalledWith(2, false);
  },
};

/** Its last point stands at a place (1b): it is B, with its distance; point 5 is selected. */
export const OnePicked: Story = {
  args: {
    points: points(7, true),
    ends: ends(at(CUBAO), at(KALAYAAN), true),
    selected: [4],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: /^Point 5/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: /^Point B/ })).toBeVisible();
  },
};

/** Three selected (1c). */
export const SeveralPicked: Story = { args: { ...OnePicked.args, selected: [2, 3, 4] } };

/** A point lit from the map lights its row, and a row pointed at lights its point. */
export const Lit: Story = {
  args: { lit: createLitPoint() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(canvas.getByRole('button', { name: /^Point 2/ }));
    await expect(args.lit.get()).toBe(1);
    args.lit.set(3);
    await expect(await canvas.findByRole('button', { name: /^Point 4/ })).toHaveClass(
      'bg-para-surface-hover',
    );
  },
};

/** Nothing drawn (1f): A waits for the first click. */
export const Empty: Story = {
  args: { points: [], ends: ends(NOWHERE, NOWHERE, false) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Origin' }),
    ).toHaveDisplayValue('Click the map where it starts');
  },
};

/** The end only guessed, from far off: in the quiet colour, for the editor to settle. */
export const EndGuessed: Story = { args: { ends: ends(at(CUBAO), at(KALAYAAN, false), false) } };

/** A return trip: the ends are the route's own, so they are shown and locked. */
export const Locked: Story = {
  args: { ...OnePicked.args, selected: [], isLocked: true },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Destination' }),
    ).toBeDisabled();
  },
};

/** An ikot has no ends to pick: A is its first point, and it comes back to it. */
export const Ikot: Story = { args: { points: points(5, false), ends: null } };

/** Three hundred points: the list scrolls inside itself, and follows the point selected. */
export const LongRoute: Story = {
  args: { ...OnePicked.args, points: points(300, true), selected: [180] },
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByTestId('points-list');
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    await waitFor(() => expect(list.scrollTop).toBeGreaterThan(0));
  },
};
