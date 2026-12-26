import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import { createQueryClient } from '@/shared/lib/query-client';
import type { LngLat } from '@/shared/utils/geo';

import { HotspotFormFrame } from './hotspot-form-frame';
import { HotspotPanel } from './hotspot-panel';
import { sampleEntryPoints, sampleStation } from '../drawing/entry-points-story-data';

const [X, Y] = [121.0424, 14.741507];
const HALF = 0.0003;
/** The four corners every sample hotspot is saved with, and is drawn by. */
const CORNERS: LngLat[] = [
  [X - HALF, Y - HALF],
  [X + HALF, Y - HALF],
  [X + HALF, Y + HALF],
  [X - HALF, Y + HALF],
];

/** Sample data only, shaped like saved rows. Not read from Supabase. */
function hotspot(
  id: string,
  name: string,
  kind: HotspotRow['kind'],
  informal: string | null = null,
): HotspotRow {
  return {
    id,
    name,
    informal,
    aliases: [],
    kind,
    point: { type: 'Point', coordinates: [X, Y] },
    area: { type: 'Polygon', coordinates: [[...CORNERS, CORNERS[0]]] },
    note: null,
    createdAt: '2026-09-21T00:00:00Z',
  };
}

/** The hotspots already saved: what the informal-name box offers while typing. */
const hotspots: HotspotRow[] = [
  hotspot('s-tala', 'Tala Jeepney Terminal', 'terminal', 'Tala'),
  hotspot('s-fairview-a', 'SM Fairview Terminal A', 'terminal', 'SM Fairview'),
  hotspot('s-malaria', 'Malaria', 'hintuan'),
];

/**
 * Just the parts of a drawing the panel reads: a four-corner outline and which
 * kind it is. Sample data only: a story has no Supabase client, so pressing
 * Save here shows an error and writes nothing.
 */
function outline(
  kind: 'terminal' | 'hintuan',
  hotspotId: string | null = null,
): ComponentProps<typeof HotspotPanel>['draw'] {
  return {
    controlPoints: CORNERS,
    area: { kind, hotspotId },
    entryPoints: sampleEntryPoints(),
    cancel: fn(),
    snapping: 0,
    unresolved: false,
  };
}

const meta = {
  title: 'Features/Studio/HotspotPanel',
  component: HotspotPanel,
  // In its frame over a map-sized box, a phone's a sheet along its foot. Publish asks the review
  // queries, so the panel sits under a query client of its own.
  decorators: [
    (Story, { args }) => (
      <QueryClientProvider client={createQueryClient()}>
        <div data-draw-host className="relative h-176 bg-neutral-200">
          <HotspotFormFrame step={args.step} isPhone={args.isPhone}>
            <Story />
          </HotspotFormFrame>
        </div>
      </QueryClientProvider>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    draw: outline('hintuan'),
    existing: null,
    existingLinks: [],
    directions: [],
    hotspots,
    step: 'details',
    isPhone: false,
    onNext: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof HotspotPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new hintuan's details: its two names, none typed yet, so it can't be saved. */
export const NewHintuan: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Hintuan details' })).toBeVisible();
    await expect(canvas.getByText('4 corners')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
    await userEvent.type(canvas.getByRole('textbox', { name: /^Ground name/ }), 'Ilalim');
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Back to the box' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

/** Its box being drawn, the first step: what to do next, and the way on. */
export const DrawingTheBox: Story = {
  args: { step: 'drawing' },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'New hintuan' })).toBeVisible();
    await expect(canvas.getByText(/^Go round the box/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Next: details' }));
    await expect(args.onNext).toHaveBeenCalledOnce();
  },
};

/** Nothing drawn yet: Next waits, and Discard leaves at once, there being nothing to lose. */
export const NothingDrawn: Story = {
  args: { step: 'drawing', draw: { ...outline('terminal'), controlPoints: [] } },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('Click where the first corner goes.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Next: details' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expect(args.draw.cancel).toHaveBeenCalledOnce();
  },
};

/** Two corners are not enough. */
export const TwoCorners: Story = {
  args: { step: 'drawing', draw: { ...outline('hintuan'), controlPoints: CORNERS.slice(0, 2) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Add at least 3 corners.');
  },
};

/** Two of its sides cross: said at once, before a save refuses it. */
export const SidesCross: Story = {
  args: {
    step: 'drawing',
    draw: {
      ...outline('hintuan'),
      controlPoints: [CORNERS[0], CORNERS[2], CORNERS[1], CORNERS[3]],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(/^Two sides of this outline cross/);
  },
};

/** A station's entry point dragged too far off while its box is drawn: put back, and said. */
export const EntryPointTooFar: Story = {
  args: {
    step: 'drawing',
    draw: {
      ...outline('hintuan', 's-boni'),
      entryPoints: sampleEntryPoints({
        station: sampleStation('MRT-3', [['Northbound', 48, 0]]),
        refusal: { kind: 'move', metres: 460 },
      }),
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('It stays where it was.');
  },
};

/** A stop name other boxes have: this one joins them. */
export const SharesAName: Story = {
  args: { draw: outline('terminal') },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('combobox', { name: /^Stop name/ }), 'sm fairview');
    await expect(canvas.getByText('SM Fairview has 1 terminal. This box joins it.')).toBeVisible();
  },
};

/** A saved hintuan with a bound: its choice as saved, and None again leaves nothing said of it. */
export const EditBoundHintuan: Story = {
  args: {
    draw: outline('hintuan', 's-malaria'),
    existing: { ...hotspots[2], bound: 'Northbound' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'Northbound' })).toBeChecked();
    await expect(await canvas.findByTestId('bound-result')).toHaveTextContent(
      'No saved route goes Northbound past this box.',
    );
    await userEvent.click(canvas.getByRole('radio', { name: 'None' }));
    await expect(canvas.queryByText(/No saved route goes/)).toBeNull();
  },
};

/** A bound picked before the outline has three corners: no line can pass it yet, so nothing is said. */
export const BoundBeforeOutline: Story = {
  args: { draw: { ...outline('hintuan'), controlPoints: [] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: 'Northbound' }));
    // The lines are read, so what follows is the answer and not the wait for them.
    await waitFor(() => expect(canvas.queryByText('Reading the lines near it…')).toBeNull());
    await expect(canvas.queryByText(/No saved route goes/)).toBeNull();
  },
};

/** A train's station serves both ways: no choice of a bound for its box, but its entry points. */
export const TrainStation: Story = {
  args: {
    draw: {
      ...outline('hintuan', 's-boni'),
      entryPoints: sampleEntryPoints({ station: sampleStation('MRT-3', []) }),
    },
    existing: { ...hotspot('s-boni', 'MRT-3 Boni Station', 'hintuan'), line: 'MRT-3' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('radio')).toBeNull();
    await expect(canvas.getByRole('heading', { name: 'Entry points' })).toBeVisible();
    await expect(canvas.getByText('MRT-3 station')).toBeVisible();
  },
};

/** An MRT-7 station, its line not running yet and so not named: told by its import's note, it has none either. */
export const PlannedStation: Story = {
  args: {
    draw: outline('hintuan', 's-tandang-sora'),
    existing: {
      ...hotspot('s-tandang-sora', 'Tandang Sora Station', 'hintuan'),
      note: 'OpenStreetMap way/1234',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('radio')).toBeNull();
    await expect(canvas.queryByRole('heading', { name: 'Entry points' })).toBeNull();
    await expect(canvas.getByText(/^Entry points are for LRT, MRT-3 and ferry/)).toBeVisible();
  },
};

/** A new terminal: the same two names, and the routes that stage here to tick. */
export const NewTerminal: Story = {
  args: { draw: outline('terminal') },
};

/** Editing a saved terminal that already carries both names and two aliases. */
export const EditTerminal: Story = {
  args: {
    draw: outline('terminal', 's-tala'),
    existing: { ...hotspots[0], aliases: ['Tala Terminal', 'Terminal Tala'] },
  },
};

/** A published terminal opened unchanged: Public, and Unpublish in the saves' place. */
export const Published: Story = {
  args: { ...EditTerminal.args, isPublished: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Tala Jeepney Terminal' })).toBeVisible();
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Public');
    await expect(canvas.getByRole('button', { name: 'Unpublish' })).toBeVisible();
  },
};

/** The same terminal opened with a corner already moved, as after a reload: no longer as published. */
export const PublishedThenReshaped: Story = {
  args: {
    ...Published.args,
    draw: {
      ...outline('terminal', 's-tala'),
      controlPoints: [[X - HALF, Y - 2 * HALF], ...CORNERS.slice(1)],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Not saved');
    await expect(canvas.queryByRole('button', { name: 'Unpublish' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeEnabled();
  },
};

/**
 * Unpublish refused (here, with no database to reach): the form stays, and says why in an alert
 * the screen reader announces.
 */
export const UnpublishRefused: Story = {
  args: Published.args,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Unpublish' }));
    const question = within(await canvas.findByTestId('confirm-dialog'));
    await userEvent.click(question.getByRole('button', { name: 'Unpublish' }));
    await expect(await canvas.findByRole('alert')).toBeVisible();
  },
};

/** On a phone: a card over the top says what is drawn, and the sheet leaves the box in sight. */
export const Phone: Story = {
  args: { isPhone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show more of the form' }));
    await expect(canvas.getByRole('button', { name: 'Show more of the map' })).toBeVisible();
  },
};

/** On a phone, waiting for an entry point's spot: the form steps aside but for that. */
export const PhonePlacing: Story = {
  args: {
    ...TrainStation.args,
    isPhone: true,
    draw: {
      ...outline('hintuan', 's-boni'),
      entryPoints: sampleEntryPoints({ station: sampleStation('MRT-3', []), isPlacing: true }),
    },
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Publish' })).toBeNull();
    await expect(canvas.queryByRole('textbox')).toBeNull();
  },
};
