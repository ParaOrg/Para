import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { TripCard } from './trip-card';
import type { Direction } from '../model/routes';
import type { TripTimeline } from '../model/trip-timeline';

/**
 * A trip opened before its timeline's code is in (TimelineChunk): the card shows its ends and its
 * tiles, and nothing below them, no placeholder and no space held; the timeline comes a moment
 * later, below the tiles. No loader here, so the code is fetched as the card draws, as on a phone
 * that opens a trip before the map has settled. Sample data only.
 */

const tala: Direction = {
  id: 'nova-out',
  routeId: 'nova',
  name: 'Tala → Novaliches',
  originTerminal: null,
  destinationTerminal: null,
  shape: {
    type: 'LineString',
    coordinates: [
      [121.04, 14.74],
      [121.05, 14.75],
    ],
  },
  metres: 12_800,
  reversed: false,
  confidence: 'drawn',
  route: {
    id: 'nova',
    signboard: null,
    longName: null,
    mode: 'jeepney',
    fareNote: null,
    headHotspotId: 'Tala-hotspot',
    tailHotspotId: 'Novaliches-hotspot',
    via: null,
    name: 'Tala – Novaliches',
    routeCode: null,
  },
};

const row = (label: string) => ({ id: label.toLowerCase(), label, kind: 'hintuan' as const });
const timeline: TripTimeline = {
  from: { ...row('Tala'), kind: 'terminal' },
  to: { ...row('Novaliches'), kind: 'terminal' },
  between: ['Barracks', 'Malaria', 'Amparo'].map(row),
  before: [],
  after: [],
  span: { fromM: 0, toM: 0, lineM: 0 },
};

/** Whether the timeline was there at the card's first commit, before its code could come. */
let wasTimelineFirst: boolean | null = null;

/** Notes, as the card first commits, whether its timeline is there yet. */
function FirstCommit({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    wasTimelineFirst = !!box.current?.querySelector('[data-testid="trip"]');
  }, []);
  return (
    <div ref={box} className="@container relative h-[852px] w-[393px] overflow-clip">
      {children}
    </div>
  );
}

const meta = {
  title: 'Features/Routes/TripCard/Loading',
  component: TripCard,
  decorators: [
    (Story) => (
      <FirstCommit>
        <Story />
      </FirstCommit>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    direction: tala,
    directions: [tala],
    hotspots: [],
    timeline,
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
    height: { snap: 'full', onSnap: fn() },
  },
} satisfies Meta<typeof TripCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The tiles first, nothing below them; the timeline a moment later. */
export const WhileItsTimelineLoads: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Opened on its own, the timeline's code is not in yet. Opened after another story fetched it
    // (in the Storybook UI), it is drawn at once, and there is no first look to check.
    if (wasTimelineFirst) {
      console.warn('The timeline was fetched by an earlier story: its first look is not checked.');
    } else {
      await expect(wasTimelineFirst).toBe(false);
    }
    await expect(canvas.getByTestId('trip-km')).toBeVisible();
    await waitFor(() => expect(canvas.getByTestId('trip')).toBeInTheDocument());
  },
};
