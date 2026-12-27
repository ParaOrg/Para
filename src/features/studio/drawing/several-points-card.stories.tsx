import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expect, userEvent, within } from 'storybook/test';

import { pointFacts } from './point-rows';
import { SAMPLE_POINTS, routedStretch, sampleDrawing, straightStretch } from './sample-drawing';
import { SeveralPointsCard } from './several-points-card';
import type { Drawing } from './use-drawing';

const points = SAMPLE_POINTS;

/** Four points: the stretch in the middle drawn by hand, the others on the streets. */
const drawing = (state: Partial<Drawing> = {}) =>
  sampleDrawing({
    controlPoints: points,
    segments: [
      routedStretch(points[0], points[1]),
      straightStretch(points[1], points[2]),
      routedStretch(points[2], points[3]),
    ],
    line: points,
    metres: 480,
    ...state,
  });

/** The card's props for what `draw` has selected, as SelectionCard gives them. */
const cardOf = (draw: Drawing): ComponentProps<typeof SeveralPointsCard> => {
  const facts = pointFacts(draw.controlPoints, draw.segments, {
    isBackward: false,
    isEndReached: false,
  });
  return {
    draw,
    points: facts.filter((p) => draw.selected.includes(p.index)),
    count: facts.length,
  };
};

const meta = {
  title: 'Features/Studio/SeveralPointsCard',
  component: SeveralPointsCard,
  // At the map's top right it stands 320 wide (SelectionCard, Figma 5448:3641).
  decorators: [
    (Story) => (
      <div className="bg-para-surface-pressed p-6">
        <div className="w-80 rounded-2xl bg-para-surface-default shadow-large">
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: cardOf(drawing({ selected: [0, 1] })),
} satisfies Meta<typeof SeveralPointsCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two side by side: how much of the line they cover, and one switch for what is between them. */
export const SideBySide: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('group', { name: '2 points selected' })).toBeVisible();
    await expect(canvas.getByText(/^Points 1 to 2 · .+ of the line$/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Straight line' }));
    await expect(args.draw.setStretches).toHaveBeenCalledWith([0], 'freehand');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear the selection' }));
    await expect(args.draw.select).toHaveBeenCalledWith(null);
  },
};

/** Some stretches on the streets and one by hand: neither side of the switch is on. */
export const Mixed: Story = {
  args: cardOf(drawing({ selected: [0, 1, 2, 3] })),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { pressed: true })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Follow streets' }));
    await expect(args.draw.setStretches).toHaveBeenCalledWith([0, 1, 2], 'snapped');
  },
};

/** Two that don't stand side by side: which they are, Delete, and no stretch between them. */
export const Apart: Story = {
  args: cardOf(drawing({ selected: [1, 3] })),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Points 2 and 4')).toBeVisible();
    await expect(canvas.queryByText('Stretches between them')).toBeNull();
    const remove = canvas.getByRole('button', { name: 'Delete 2 points' });
    await expect(remove).toHaveAttribute('aria-keyshortcuts', 'Delete Backspace');
    await userEvent.click(remove);
    await expect(args.draw.deleteSelected).toHaveBeenCalledOnce();
  },
};

/** Two of a hotspot's four corners: deleting both would leave two, so the card says why instead. */
export const HotspotCornersKept: Story = {
  args: cardOf(drawing({ selected: [1, 2], area: { kind: 'terminal', hotspotId: null } })),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('2 corners selected')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /^Delete/ })).toBeNull();
    await expect(canvas.getByText('A hotspot needs 3 corners')).toBeVisible();
  },
};
