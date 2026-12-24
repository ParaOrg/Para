import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow, LineStringGeoJSON } from '@/features/routes/model/routes';
import { createQueryClient } from '@/shared/lib/query-client';

import { DraftLockNotice } from './draft-lock-notice';
import { TripCardExtras } from './trip-card-extras';

/** Sample data only, shaped like saved rows. Not read from Supabase. */
const line: LineStringGeoJSON = {
  type: 'LineString',
  coordinates: [
    [121.0424, 14.741507],
    [121.0583, 14.7342],
  ],
};

const out: DirectionRow = {
  id: 'sample-out',
  routeId: 'sample-route',
  name: 'Tala → SM Fairview',
  originTerminal: null,
  destinationTerminal: null,
  shape: line,
  reversed: false,
  confidence: 'drawn',
  updatedAt: '2026-09-21T00:00:00Z',
  route: {
    id: 'sample-route',
    signboard: null,
    routeCode: null,
    shortName: null,
    longName: null,
    mode: 'jeepney',
    fareNote: null,
    fareAsOf: null,
    headHotspotId: 'sample-tala',
    tailHotspotId: 'sample-fairview',
    via: null,
    name: 'Tala – SM Fairview',
  },
};

/** The way back, not drawn yet: an empty slot. */
const back: DirectionRow = {
  ...out,
  id: 'sample-back',
  name: 'SM Fairview → Tala',
  shape: null,
  reversed: true,
};

const hotspot = (id: string, name: string, coordinates: [number, number]): HotspotRow => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates },
  area: null,
  note: null,
  createdAt: '2026-09-21T00:00:00Z',
});

const meta = {
  title: 'Features/Studio/TripCardExtras',
  component: TripCardExtras,
  // Under the trip card's tiles, at the card's width, as route-facts.stories.tsx
  // has it. The `phone` parameter puts it at a handset's width.
  decorators: [
    (Story, ctx) => (
      // The signboards read the editor's draft through TanStack Query; a client of its own.
      <QueryClientProvider client={createQueryClient()}>
        <div className={ctx.parameters.phone ? 'w-[390px] bg-surface' : 'w-[369px] bg-surface'}>
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
  parameters: { layout: 'padded' },
  args: {
    direction: out,
    metres: 6_400,
    directions: [out, back],
    hotspots: [
      hotspot('sample-tala', 'Tala', [121.0424, 14.741507]),
      hotspot('sample-fairview', 'SM Fairview', [121.0583, 14.7342]),
    ],
    hotspotsAlong: () => [],
    canEdit: true,
    onEdit: fn(),
    onExtend: fn(),
    onDelete: fn(),
    onSignboardsChanged: fn(),
    signboardLibrary: { openAll: fn(), openNew: fn(), refusal: null, setRefusal: fn() },
  },
} satisfies Meta<typeof TripCardExtras>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An editor on a drawn direction: Edit, Extend and Delete, the export, the signboards. */
export const EditorDrawn: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Edit route' }));
    await expect(args.onEdit).toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: /Extend/ })).toBeVisible();
    await expect(canvas.getByRole('button', { name: /Delete/ })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Draw the return trip' })).toBeNull();
  },
};

/**
 * An editor on a drawn direction whose way back is not drawn yet: "Draw the return trip" beside
 * Edit, Extend and Delete, starting the drawing ⇅ on the ends card starts too.
 */
export const EditorOtherWayUndrawn: Story = {
  args: { onDrawOtherWay: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Draw the return trip' }));
    await expect(args.onDrawOtherWay).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('button', { name: /Extend/ })).toBeVisible();
  },
};

/** An editor on the undrawn way back: no Extend, as the workshop offers none. */
export const EditorUndrawn: Story = {
  args: { direction: back, onExtend: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Edit route' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Extend/ })).toBeNull();
  },
};

/** Signed out: the facts and the export, none of the editor's actions or signboards. */
export const SignedOut: Story = {
  args: { canEdit: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Edit route' })).toBeNull();
    await expect(canvas.queryByRole('button', { name: /Delete/ })).toBeNull();
  },
};

/** Another editor's draft of the route: the notice stands where Edit, Extend and Delete were. */
export const ChangedByAnotherEditor: Story = {
  args: {
    canEdit: false,
    notice: <DraftLockNotice lock={{ state: 'other', name: 'Marisol' }} onRetry={fn()} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Being changed by Marisol');
    await expect(canvas.queryByRole('button', { name: 'Edit route' })).toBeNull();
  },
};

/** Signed out on the undrawn way back. */
export const SignedOutUndrawn: Story = {
  args: { canEdit: false, direction: back, onExtend: undefined },
};

/** At phone width, an editor on a drawn direction, as the studio shows it on a phone. */
export const Phone: Story = {
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
