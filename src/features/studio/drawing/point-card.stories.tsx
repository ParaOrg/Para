import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expect, userEvent, within } from 'storybook/test';

import type { LngLat } from '@/shared/utils/geo';

import { PointCard } from './point-card';
import { pointFacts } from './point-rows';
import { SAMPLE_POINTS, routedStretch, sampleDrawing, straightStretch } from './sample-drawing';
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

/** The card's props for the point `index` of `draw`, as SelectionCard gives them. */
const cardOf = (
  draw: Drawing,
  index: number,
  isBackward = false,
): ComponentProps<typeof PointCard> => {
  const facts = pointFacts(draw.controlPoints, draw.segments, { isBackward, isEndReached: false });
  const position = facts.findIndex((p) => p.index === index);
  return {
    draw,
    point: facts[position],
    before: facts[position - 1],
    after: facts[position + 1],
    count: facts.length,
  };
};

const TERMINAL = { kind: 'terminal', hotspotId: null } as const;

const meta = {
  title: 'Features/Studio/PointCard',
  component: PointCard,
  // On its point it stands 304 wide (AnchoredCard, Figma 5448:3365).
  decorators: [
    (Story) => (
      <div className="bg-para-surface-pressed p-6">
        <div className="w-76 rounded-2xl bg-para-surface-default shadow-large">
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: cardOf(drawing(), 1),
} satisfies Meta<typeof PointCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A point in the middle: where it is, the stretch on each side of it, and Delete. The one in
 * follows the streets; the one out is straight, and Follow streets turns it back.
 */
export const MiddlePoint: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('group', { name: 'Point 2 of 4' })).toBeVisible();
    await expect(canvas.getByText(/^Sinai Street · after /)).toBeVisible();
    const into = within(canvas.getByRole('group', { name: 'Stretch from point 1' }));
    await expect(into.getByRole('button', { pressed: true })).toHaveTextContent('Follow streets');
    const outOf = within(canvas.getByRole('group', { name: 'Stretch to point 3' }));
    await expect(outOf.getByRole('button', { pressed: true })).toHaveTextContent('Straight line');
    await userEvent.click(outOf.getByRole('button', { name: 'Follow streets' }));
    await expect(args.draw.setStretches).toHaveBeenCalledWith([1], 'snapped');
    // The one it already is does nothing.
    await userEvent.click(into.getByRole('button', { name: 'Follow streets' }));
    await expect(args.draw.setStretches).toHaveBeenCalledOnce();
    const remove = canvas.getByRole('button', { name: 'Delete this point' });
    // A mouse's keyboard has the same Delete (use-draw-keys.ts): the button says so.
    await expect(remove).toHaveAttribute('aria-keyshortcuts', 'Delete Backspace');
    await userEvent.click(remove);
    await expect(args.draw.deleteSelected).toHaveBeenCalledOnce();
    const close = canvas.getByRole('button', { name: 'Close' });
    await expect(close).toHaveAttribute('aria-keyshortcuts', 'Escape');
    await expect(close).toHaveAttribute('title', 'Close (Escape)');
    await userEvent.click(close);
    await expect(args.draw.select).toHaveBeenCalledWith(null);
  },
};

/** The first point: only the stretch out of it. */
export const FirstPoint: Story = {
  args: cardOf(drawing(), 0),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/^Stretch from/)).toBeNull();
    await expect(canvas.getByTestId('stretch-0')).toBeVisible();
  },
};

/** The last point: only the stretch into it. */
export const LastPoint: Story = {
  args: cardOf(drawing(), 3),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('stretch-2')).toBeVisible();
    await expect(canvas.queryByText(/^Stretch to/)).toBeNull();
  },
};

/**
 * A line drawn from its far end is counted the jeeps' way: the second point drawn is the third
 * passed, and the stretch into it is the one drawn after it.
 */
export const DrawnFromTheFarEnd: Story = {
  args: cardOf(drawing(), 1, true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Point 3 of 4')).toBeVisible();
    await expect(
      within(canvas.getByRole('group', { name: 'Stretch from point 2' })).getByRole('button', {
        pressed: true,
      }),
    ).toHaveTextContent('Straight line');
  },
};

/** A hotspot's corner, one of four: Delete, and no stretches — every edge is straight. */
export const HotspotCorner: Story = {
  args: cardOf(drawing({ area: TERMINAL }), 2),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Corner 3 of 4')).toBeVisible();
    await expect(canvas.queryByText(/^Stretch/)).toBeNull();
  },
};

/** One of only three corners: it cannot go, and the card says why instead of offering Delete. */
export const HotspotCornerKept: Story = {
  args: cardOf(drawing({ area: TERMINAL, controlPoints: points.slice(0, 3) }), 0),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: /^Delete/ })).toBeNull();
    await expect(canvas.getByText('A hotspot needs 3 corners')).toBeVisible();
  },
};

/** A long route, a point late in it: the numbers grow, the card keeps its width. */
export const LongRoute: Story = {
  args: cardOf(
    drawing({
      controlPoints: Array.from({ length: 128 }, (_, i): LngLat => [121 + i / 1000, 14.74]),
      segments: Array.from({ length: 127 }, (_, i) =>
        (i % 2 ? straightStretch : routedStretch)(
          [121 + i / 1000, 14.74],
          [121 + (i + 1) / 1000, 14.74],
        ),
      ),
    }),
    46,
  ),
};
