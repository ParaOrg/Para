import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { sampleEntryPoints } from './entry-points-story-data';
import { missedSegment, RouterRefusal } from './router-misses';
import { routedStretch, SAMPLE_POINTS, sampleDrawing } from './sample-drawing';
import { StripNote } from './strip-note';

const drawn = { controlPoints: SAMPLE_POINTS };
/** The sample line's last stretch, left straight for `why`. */
const missed = (why: Error) => ({
  ...drawn,
  segments: [
    routedStretch(SAMPLE_POINTS[0], SAMPLE_POINTS[1]),
    routedStretch(SAMPLE_POINTS[1], SAMPLE_POINTS[2]),
    missedSegment(SAMPLE_POINTS[2], SAMPLE_POINTS[3], why),
  ],
});

const meta = {
  title: 'Features/Studio/StripNote',
  component: StripNote,
  decorators: [
    (Story) => (
      <div className="@container flex min-w-160 justify-center bg-para-surface-pressed p-6">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { draw: sampleDrawing(drawn) },
} satisfies Meta<typeof StripNote>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing placed yet: the first click is where the jeep leaves from. */
export const FirstClick: Story = {
  args: { draw: sampleDrawing() },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Click where the jeep leaves from.'),
    ).toBeVisible();
  },
};

/** Snap picked: the next point follows the streets. */
export const SnapHint: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Click to add a point. It follows the streets.'),
    ).toBeVisible();
  },
};

/** Draw picked: the next point is reached straight. */
export const DrawToolHint: Story = {
  args: { draw: sampleDrawing({ ...drawn, freehand: true }) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Click to add a point. It goes straight.'),
    ).toBeVisible();
  },
};

/** A hotspot's box with nothing drawn yet: where its first corner goes. */
export const FirstCorner: Story = {
  args: { draw: sampleDrawing({ area: { kind: 'hintuan', hotspotId: null } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Click where the first corner goes.')).toBeVisible();
  },
};

/** Move picked: a click adds nothing, and nothing is said. */
export const NoHintInMove: Story = {
  args: { draw: sampleDrawing({ ...drawn, moving: true }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('draw-hint')).toBeNull();
  },
};

/** The router did not answer: the stretch is straight, and can be asked for again. */
export const RouterUnanswered: Story = {
  args: { draw: sampleDrawing(missed(new Error('OSRM 503'))) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Drawn straight: no answer from the router.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.draw.setStretches).toHaveBeenCalledWith([2], 'snapped');
  },
};

/** The router did not answer, at phone width. */
export const RouterUnansweredPhone: Story = {
  args: RouterUnanswered.args,
  decorators: [
    (Story) => (
      <div className="flex w-75 justify-center">
        <Story />
      </div>
    ),
  ],
};

/** The router refused the last point: it can be asked again, once a road is there. */
export const RouterTooFar: Story = {
  args: { draw: sampleDrawing(missed(new RouterRefusal('NoSegment', 'coordinate 1'))) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Drawn straight: too far from a road.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeVisible();
  },
};

/** The router has kept a stretch waiting for over a second (D11). */
export const RouterSlow: Story = {
  args: { draw: sampleDrawing({ ...drawn, snapping: 1 }) },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Finding the streets…', {}, { timeout: 3000 }),
    ).toBeVisible();
  },
};

/** No internet with Snap picked: what the next stretches will be (D11). */
export const Offline: Story = {
  beforeEach: () => {
    const setOnline = (isOnline: boolean) => {
      Object.defineProperty(navigator, 'onLine', { value: isOnline, configurable: true });
    };
    setOnline(false);
    return () => {
      setOnline(true);
    };
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('No internet. New stretches are straight for now.'),
    ).toBeVisible();
  },
};

/** For a few seconds after Delete, in the hint's place: the point back where it was. */
export const PutBackAfterDelete: Story = {
  args: { draw: sampleDrawing({ ...drawn, canPutBack: true, deletedCount: 1 }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Point deleted')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Put back' }));
    await expect(args.draw.putBack).toHaveBeenCalledOnce();
  },
};

/** After a Delete of three points: all three back, in one Put back. */
export const PutBackSeveral: Story = {
  args: { draw: sampleDrawing({ ...drawn, canPutBack: true, deletedCount: 3 }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('3 points deleted')).toBeVisible();
  },
};

/** The same, for a hotspot's corner. */
export const PutBackCorner: Story = {
  args: {
    draw: sampleDrawing({
      ...drawn,
      canPutBack: true,
      deletedCount: 1,
      area: { kind: 'terminal', hotspotId: null },
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Corner deleted')).toBeVisible();
  },
};

/** A finger tap landed on a saved line: the offer to follow it to its end. */
export const FollowOffer: Story = {
  args: {
    draw: sampleDrawing({
      ...drawn,
      followOffer: { ids: ['sample-out'], at: SAMPLE_POINTS[3], point: SAMPLE_POINTS[3] },
    }),
  },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByTestId('follow-chip'));
    await expect(args.draw.takeFollowOffer).toHaveBeenCalledOnce();
  },
};

/** The next entry point waiting for its place beside the form, one selected meanwhile: the map's next click is not a move, so nothing is said of moving. */
export const PlacingWithOneSelected: Story = {
  args: {
    draw: sampleDrawing({
      ...drawn,
      area: { kind: 'hintuan', hotspotId: null },
      entryPoints: sampleEntryPoints({ isPlacing: true, selectedId: 'sample-1' }),
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Drag to move/)).toBeNull();
  },
};

/** The same one selected with nothing waiting: how to move it. */
export const EntryPointSelected: Story = {
  args: {
    draw: sampleDrawing({
      ...drawn,
      area: { kind: 'hintuan', hotspotId: null },
      entryPoints: sampleEntryPoints({ selectedId: 'sample-1' }),
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Drag to move/)).toBeVisible();
  },
};
