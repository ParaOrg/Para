import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { sampleEntryPoints } from './entry-points-story-data';
import { SAMPLE_POINTS, sampleDrawing } from './sample-drawing';
import { StripNote } from './strip-note';

const drawn = { controlPoints: SAMPLE_POINTS };

const meta = {
  title: 'Features/Studio/StripNote',
  component: StripNote,
  decorators: [
    (Story) => (
      <div className="@container flex min-w-160 justify-center bg-surface-quaternary p-6">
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

/** Move picked: a click adds nothing, and nothing is said. */
export const NoHintInMove: Story = {
  args: { draw: sampleDrawing({ ...drawn, moving: true }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('draw-hint')).toBeNull();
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
    isBeside: true,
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
    isBeside: true,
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
