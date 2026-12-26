import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { FromRecording } from './from-recording';
import { isMark } from '../along-the-way';
import { storyOpened } from '../contributor-story-detail';

const marks = storyOpened().way.filter(isMark);

const meta = {
  title: 'Features/Studio/FromRecording',
  component: FromRecording,
  args: {
    source: {
      kind: 'direction',
      names: { start: 'Cubao', end: 'SM Fairview' },
      ride: 'jeep',
      marks,
      leftBehind: ['the walk', 'the fare', 'the times', 'the note'],
    },
    onForget: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-raised p-5 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FromRecording>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const card = within(within(canvasElement).getByRole('region', { name: 'From the recording' }));
    await expect(card.getByText('3 flagged stops and 3 hintos, to look at only')).toBeVisible();
    await expect(
      card.getByText('Left behind: the walk, the fare, the times and the note'),
    ).toBeVisible();
    await userEvent.click(card.getByRole('button', { name: 'Not from a recording' }));
    await expect(args.onForget).toHaveBeenCalled();
  },
};

/** A part of a ride whose contributor said nothing: its ends have no names, and no ride came. */
export const PartOfAnUnsaidRide: Story = {
  args: {
    source: {
      kind: 'direction',
      names: { start: '', end: '' },
      ride: null,
      marks: [],
      leftBehind: ['the rest of the ride', 'the times'],
    },
  },
};

/** After a reload, or once the recording is not available: the drawing is kept, the rest is not. */
export const AfterReload: Story = {
  args: { source: { kind: 'direction', names: null, ride: null, marks: [], leftBehind: [] } },
};
