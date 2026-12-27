import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { DeleteNote } from './delete-note';
import { HotspotActions } from './hotspot-actions';
import { HotspotCard } from './hotspot-card';

/** Sample data only, shaped like saved rows. Not read from Supabase. */
const terminal: HotspotRow = {
  id: 'tala',
  name: 'Tala Jeepney Terminal',
  informal: 'Tala',
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [121.0467, 14.7478] },
  area: null,
  note: null,
  createdAt: '2026-09-12T00:00:00Z',
};

const gate: HotspotRow = {
  ...terminal,
  id: 'tala-gate',
  name: 'Tala gate',
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.0475, 14.7478] },
};

const drawn = (key: string, to: string, km: number, reversed = false): Direction => ({
  id: key + (reversed ? '-back' : '-out'),
  routeId: key,
  name: reversed ? `${to} → Tala` : `Tala → ${to}`,
  originTerminal: null,
  destinationTerminal: null,
  shape: {
    type: 'LineString',
    coordinates: [
      [121.04, 14.7],
      [121.04, 14.7 + km / 111.2],
    ],
  },
  reversed,
  confidence: 'drawn',
  route: {
    id: key,
    signboard: null,
    longName: null,
    mode: 'jeepney',
    fareNote: null,
    headHotspotId: 'tala',
    tailHotspotId: `${key}-tail`,
    via: null,
    name: `Tala – ${to}`,
  },
});
const ROUTES = [
  drawn('nova', 'Novaliches', 12.4),
  drawn('nova', 'Novaliches', 13.1, true),
  drawn('sm', 'SM Fairview', 9.4),
  drawn('sm', 'SM Fairview', 11.2, true),
];

/** As the map holds it: its height kept, and the panel in a map's box. */
function LiveCard(props: ComponentProps<typeof HotspotCard>) {
  const [snap, onSnap] = useState<SheetHeight['snap']>(0.55);
  return <HotspotCard {...props} height={{ snap, onSnap }} />;
}

const meta = {
  title: 'Features/Studio/HotspotCard',
  component: HotspotCard,
  render: (args) => (
    <div data-map-box className="@container relative h-screen bg-para-surface-page">
      <LiveCard {...args} />
    </div>
  ),
  parameters: { layout: 'fullscreen' },
  args: {
    hotspot: terminal,
    status: 'published',
    linked: ROUTES,
    hotspots: { hotspots: [terminal], hotspotsAlong: () => [] },
    actions: <HotspotActions kind="terminal" onEdit={fn()} onTakeDown={fn()} />,
    onRoute: fn(),
    onPoint: fn(),
    onShown: fn(),
    onSibling: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof HotspotCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its routes, the way there first; ⇄ lists the way back, and a row opens its route. */
export const Terminal: Story = {
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByText('Terminal · routes start here')).toBeVisible();
    await expect(args.onShown).toHaveBeenLastCalledWith(['nova-out', 'sm-out']);
    await userEvent.click(card.getByRole('button', { name: 'Show the way back' }));
    await expect(args.onShown).toHaveBeenLastCalledWith(['nova-back', 'sm-back']);
    await userEvent.click(card.getByRole('button', { name: /SM Fairview to Tala/ }));
    await expect(args.onRoute).toHaveBeenCalledWith(ROUTES[3]);
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalled();
  },
};

/** One box of a place with company: its other boxes, how far each is, a tap away. */
export const PartOfAPlace: Story = {
  args: { hotspots: { hotspots: [terminal, gate], hotspotsAlong: () => [] } },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByText('Part of Tala · 1 terminal, 1 hintuan')).toBeVisible();
    await userEvent.click(card.getByRole('button', { name: /Tala gate Hintuan · 90 m away/ }));
    await expect(args.onSibling).toHaveBeenCalledWith('tala-gate');
  },
};

/** A phone's sheet: its two buttons stay on the screen's edge, whatever its height. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** A hintuan with a note, and no route through it yet. */
export const NoRoutes: Story = {
  args: {
    hotspot: {
      ...gate,
      informal: null,
      note: 'Wait under the waiting shed across from the chapel.',
    },
    linked: [],
    actions: <HotspotActions kind="hintuan" onEdit={fn()} onTakeDown={fn()} />,
  },
};

/** Drawn one way only: that way, and nothing to switch to. */
export const OneWay: Story = {
  args: { linked: ROUTES.filter((v) => v.reversed) },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByText('Routes here · 2')).toBeVisible();
    await expect(card.queryByTestId('card-flip')).toBeNull();
  },
};

/** The editor has a draft of it: when it was changed. */
export const OwnDraft: Story = {
  args: { status: 'draft', changed: 'Changed 2 hours ago, by you' },
};

/** A route ends here, so it cannot be taken down yet. */
export const ARouteEndsHere: Story = {
  args: {
    notice: (
      <DeleteNote
        subjectId="tala"
        standing={{
          subjectId: 'tala',
          state: 'stopped',
          text: '“Tala” is where Tala to Novaliches ends. Delete that route first.',
        }}
      />
    ),
  },
};
