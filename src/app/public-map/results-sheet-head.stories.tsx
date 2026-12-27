import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import { NEARBY_STORY_ROUTES } from '@/features/routes/cards/nearby-routes-story-data';
import { RouteCardList } from '@/features/routes/cards/route-card-list';
import type { Direction } from '@/features/routes/model/routes';

import { ResultsSheetHead } from './results-sheet-head';

/** The top of a picked route's cards on a phone (Figma frame 7, 5385:2707). */
const meta = {
  title: 'App/PublicMap/ResultsSheetHead',
  component: ResultsSheetHead,
  args: { title: 'Cubao – Divisoria', onBack: fn() },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 pt-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ResultsSheetHead>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "‹ Results" goes back to the list; the route's name on the right. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Back to Results' }));
    await expect(args.onBack).toHaveBeenCalled();
  },
};

/** A long name is cut short; "‹ Results" stays whole. */
export const LongName: Story = {
  args: { title: 'Parañaque Integrated Terminal Exchange – San Jose del Monte via Commonwealth' },
};

/** Docked under the wide map's field: the row alone, no grabber. */
export const Wide: Story = {
  decorators: [
    (Story) => (
      <div className="@container w-280">
        <div className="w-96">
          <Story />
        </div>
      </div>
    ),
  ],
};

const there = NEARBY_STORY_ROUTES[1].ways[0].direction;
const BOTH_WAYS: Direction[] = [
  there,
  { ...there, id: `${there.id}-back`, name: 'SM Fairview → Tala', reversed: true },
];
/** A loop: one direction, called by its signboard. */
const LOOP: Direction[] = [
  {
    ...there,
    name: 'UP – Ikot',
    route: {
      ...there.route,
      name: 'UP – Ikot',
      signboard: 'UP – Ikot',
      headHotspotId: null,
      tailHotspotId: null,
      isLoop: true,
    },
  },
];

/** The cards of a route picked in search, the head over them, on a map of this width. */
function OverCards({ routes, width }: { routes: Direction[]; width: string }) {
  return (
    <div className={`@container relative h-[852px] overflow-clip bg-surface-secondary ${width}`}>
      <RouteCardList
        routes={routes}
        back={false}
        listing="both-ways"
        head={<ResultsSheetHead title={routes[0].route.name} onBack={fn()} />}
        height={{ snap: TRIP_OPENS_AT, onSnap: fn() }}
        onRoute={fn()}
        onHotspot={fn()}
        onClose={fn()}
      />
    </div>
  );
}

/** Over the route's two directions, a card each: one sheet, named "1 Route" for a screen reader. */
export const OverBothWays: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <OverCards routes={BOTH_WAYS} width="w-98.25" />,
  play: async ({ canvasElement }) => {
    const sheet = within(canvasElement).getByRole('dialog', { name: '1 Route' });
    await expect(within(sheet).getByRole('button', { name: 'Back to Results' })).toBeVisible();
    await expect(within(sheet).getAllByTestId('chooser-select')).toHaveLength(2);
  },
};

/** A loop has one direction, so one card. */
export const OverALoop: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <OverCards routes={LOOP} width="w-98.25" />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('chooser-select')).toHaveLength(1);
  },
};

/** On a wide map, docked: the row over the cards, no grabber. */
export const OverBothWaysWide: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <OverCards routes={BOTH_WAYS} width="w-280" />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('chooser-select')).toHaveLength(2);
  },
};
