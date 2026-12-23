import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { groupBySignboard, type ListedDirection } from './hotspot-checks';
import { PassesThrough } from './passes-through';
import { PANEL } from './sheet';

/** Sample directions only, as the lists read them. Not read from Supabase. */
/** One route's two ways, under its generated name. */
const route = (routeId: string, routeName: string, from: string, to: string): ListedDirection[] =>
  [`${from} → ${to}`, `${to} → ${from}`].map((name, i) => ({
    id: `${routeId}-${i}`,
    routeId,
    name,
    route: { name: routeName },
  }));

/**
 * A hintuan's routes on the hotspot panel (HotspotPanel): the directions that
 * pass under the outline and stop there, read-only: its outline and its bound decide.
 */
const meta = {
  title: 'Features/Studio/PassesThrough',
  component: PassesThrough,
  decorators: [
    (Story) => (
      <div className={PANEL}>
        <Story />
      </div>
    ),
  ],
  args: {
    groups: groupBySignboard([
      ...route('tala', 'Tala – SM Fairview', 'Tala', 'SM Fairview'),
      ...route('novaliches', 'Novaliches – SM Fairview', 'Novaliches', 'SM Fairview'),
    ]),
  },
} satisfies Meta<typeof PassesThrough>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two routes pass under it, each with its two ways on one line. */
export const AFewRoutes: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Tala – SM Fairview')).toBeVisible();
    await expect(canvas.getByText(/Tala → SM Fairview · SM Fairview → Tala/)).toBeVisible();
    await expect(canvas.queryByText(/beside/)).toBeNull();
  },
};

/**
 * A route both of whose ways stop beside the box rather than passing under it (ADR 0013):
 * "beside" once, after its name, in the panel's secondary words' style, as a word, not a colour
 * alone; its ways carry none of their own.
 */
export const Beside: Story = {
  args: { besideIds: new Set(['tala-0', 'tala-1']) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('beside')).toBeVisible();
    await expect(canvas.getByText(/Tala → SM Fairview · SM Fairview → Tala$/)).toBeVisible();
    await expect(canvas.getByText('Tala – SM Fairview').parentElement).toHaveTextContent(
      'Tala – SM Fairview beside · Tala → SM Fairview · SM Fairview → Tala',
    );
  },
};

/** One way of a route stops beside the box and the other passes under it: the word follows that way alone. */
export const BesideOneWay: Story = {
  args: { besideIds: new Set(['novaliches-0']) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('beside')).toBeVisible();
    await expect(canvas.getByText('Novaliches – SM Fairview').parentElement).toHaveTextContent(
      'Novaliches – SM Fairview · Novaliches → SM Fairview beside · SM Fairview → Novaliches',
    );
  },
};

/** No saved route passes under it yet. */
export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/No saved route passes under this outline yet/),
    ).toBeVisible();
  },
};

/** Routes pass, but its bound has every one skip it, which the bound's own list says: only the Carousel's choice is left. */
export const EverySkipped: Story = {
  args: { groups: [], isEverySkipped: true, station: null, onStationChange: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('checkbox', { name: /EDSA Carousel station/ })).toBeVisible();
    await expect(canvas.queryByText(/Passes through/)).toBeNull();
    await expect(canvas.queryByText(/No saved route passes/)).toBeNull();
  },
};

/** The lines near the outline are still being read, and none is known yet: it does not say that none pass. */
export const Reading: Story = {
  args: { groups: [], isReading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/Passes through/)).toBeNull();
    await expect(canvas.queryByText(/No saved route passes/)).toBeNull();
  },
};

/**
 * A plain hintuan, with the choice to mark it an EDSA Carousel station: ticked, only the Carousel's
 * routes of the lines pass under it (servedBy); a road route passing it still lists it.
 */
export const CarouselStationChoice: Story = {
  args: { station: null, onStationChange: fn() },
  play: async ({ args, canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox', { name: /EDSA Carousel station/ });
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(args.onStationChange).toHaveBeenCalledWith('EDSA-C');
  },
};

/** Marked an EDSA Carousel station: unticking it makes it a plain hintuan again. */
export const CarouselStation: Story = {
  args: { station: 'EDSA-C', onStationChange: fn() },
  play: async ({ args, canvasElement }) => {
    const box = within(canvasElement).getByRole('checkbox', { name: /EDSA Carousel station/ });
    await expect(box).toBeChecked();
    await userEvent.click(box);
    await expect(args.onStationChange).toHaveBeenCalledWith(null);
  },
};

/** A train's station: its line came with its import, so there is no Carousel choice. */
export const TrainStation: Story = {
  args: { station: 'MRT-3', onStationChange: fn() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('checkbox')).toBeNull();
  },
};

/**
 * At a phone's width, in the panel's full-screen sheet, the ways wrapping
 * under their route: the sheet follows the viewport, not this box.
 */
export const Phone: Story = {
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
