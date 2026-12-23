import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { TripCard } from './trip-card';
import type { Direction } from '../model/routes';
import type { TripTimeline } from '../model/trip-timeline';

/**
 * A trip opened before its body's code is in (TripDetail): the card shows its ends, and nothing
 * below them, no placeholder and no space held; its tiles and stops come a moment later. No loader
 * here, so the code is fetched as the card draws, as on a phone that opens a trip before the map has
 * settled. Sample data only.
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

/** Whether the tiles and stops were there at the card's first commit, before their code could come. */
let wasBodyFirst: boolean | null = null;

/** Notes, as the card first commits, whether its body is there yet. */
function FirstCommit({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    wasBodyFirst = !!box.current?.querySelector('[data-testid="trip-km"], [data-testid="trip"]');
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

/** The ends first, nothing below them; the tiles and the stops a moment later. */
export const WhileItsBodyLoads: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Opened on its own, the body's code is not in yet. Opened after another story fetched it
    // (in the Storybook UI), it is drawn at once, and there is no first look to check.
    if (wasBodyFirst) {
      console.warn('The body was fetched by an earlier story: its first look is not checked.');
    } else {
      await expect(wasBodyFirst).toBe(false);
    }
    await expect(canvas.getByTestId('trip-ends')).toBeVisible();
    await waitFor(() => expect(canvas.getByTestId('trip')).toBeInTheDocument());
    await expect(canvas.getByTestId('trip-km')).toBeVisible();
  },
};
