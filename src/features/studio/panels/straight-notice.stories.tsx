import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { StraightNotice } from './straight-notice';
import { missedSegment, RouterRefusal } from '../drawing/router-misses';
import { routedStretch, SAMPLE_POINTS, sampleDrawing } from '../drawing/sample-drawing';

/** The sample line, its last two stretches left straight for `why`. */
const missedLine = (why: Error) =>
  sampleDrawing({
    controlPoints: SAMPLE_POINTS,
    segments: [
      routedStretch(SAMPLE_POINTS[0], SAMPLE_POINTS[1]),
      missedSegment(SAMPLE_POINTS[1], SAMPLE_POINTS[2], why),
      missedSegment(SAMPLE_POINTS[2], SAMPLE_POINTS[3], why),
    ],
  });

const meta = {
  title: 'Features/Studio/StraightNotice',
  component: StraightNotice,
  parameters: { studio: true },
  decorators: [
    (Story) => (
      <div className="w-84 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StraightNotice>;

export default meta;

type Story = StoryObj<typeof meta>;

/** One button asks for every one of them again. */
export const NoAnswer: Story = {
  args: { draw: missedLine(new Error('OSRM 503')) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.draw.setStretches).toHaveBeenCalledWith([1, 2], 'snapped');
  },
};

/** The router answered, and found no road there. */
export const TooFarFromARoad: Story = {
  args: { draw: missedLine(new RouterRefusal('NoSegment', 'coordinate 1')) },
};
