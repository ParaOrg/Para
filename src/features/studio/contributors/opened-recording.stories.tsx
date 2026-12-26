import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import {
  STORY_CUT,
  STORY_HIDDEN,
  STORY_JEEP,
  STORY_UNNAMED,
  STORY_WITHDRAWN,
} from './contributor-story-data';
import { STORY_ALL_WALK_DETAIL, STORY_CUT_DETAIL, storyOpened } from './contributor-story-detail';
import { OpenedRecording } from './opened-recording';
import { WithStoryPhone } from './with-story-phone';

const meta = {
  title: 'Features/Studio/OpenedRecording',
  component: OpenedRecording,
  args: {
    contribution: STORY_JEEP,
    recording: storyOpened(),
    isPhone: false,
    litKey: null,
    showHidden: false,
    isStarting: false,
    onStart: fn(),
    onDrawHintuan: fn(),
    onTakePart: fn(),
    onClose: fn(),
    onNotice: fn(),
  },
  decorators: [
    (Story) => (
      <WithStoryPhone>
        <div className="flex h-226 w-96 flex-col bg-para-surface-raised font-sn-pro">
          <Story />
        </div>
      </WithStoryPhone>
    ),
  ],
} satisfies Meta<typeof OpenedRecording>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One ride with a walk to it: its line is used from the foot, its stops and hintos from their rows. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole('heading', { name: 'Cubao to SM Fairview' });
    await waitFor(() => expect(heading).toHaveFocus());
    await expect(canvas.getByText('Jeep · ₱35 · Jan 25, 2026')).toBeVisible();
    const way = within(canvas.getByRole('list', { name: 'Flags and hintos' }));
    await expect(way.getAllByRole('listitem')).toHaveLength(6);
    await userEvent.click(way.getByRole('button', { name: /^Draw a hintuan here: Hinto, 4 min/ }));
    await expect(args.onDrawHintuan).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'hinto', seconds: 240 }),
    );
    await userEvent.click(way.getByRole('button', { name: /^Draw a hintuan here: Near Philcoa/ }));
    await expect(args.onDrawHintuan).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'flag', note: 'Many get off here' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: /^Use this line · / }));
    await expect(args.onStart).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'direction', startName: 'Cubao' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Take a part' }));
    await expect(args.onTakePart).toHaveBeenCalled();
  },
};

/** Two rides, six hours long: each has its own Use, and it says it may have been cut. */
export const TwoRidesCut: Story = {
  args: { contribution: STORY_CUT, recording: storyOpened(STORY_CUT, STORY_CUT_DETAIL) },
  render: function TwoRides(args) {
    const [piece, setPiece] = useState<number | null>(null);
    return (
      <OpenedRecording
        {...args}
        recording={{ ...args.recording, highlightedPiece: piece, highlight: setPiece }}
      />
    );
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Walks and rides' })).toBeVisible();
    await expect(canvas.getAllByText('Cut at 6 hours')).toHaveLength(2);
    await expect(canvas.queryByRole('button', { name: /^Use this line/ })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Use Ride 1' }));
    await expect(args.onStart).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'direction' }),
    );
  },
};

export const Reading: Story = {
  args: { recording: { ...storyOpened(STORY_JEEP, null), isReading: true } },
};

/** Its trail could not be read: the list's own line may still be used. */
export const Failed: Story = {
  args: { recording: { ...storyOpened(STORY_JEEP, null), hasFailed: true, retry: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: /^Use this line/ })).toBeEnabled();
    // Nothing tells whether it walked, so no part may be taken.
    await expect(canvas.getByRole('button', { name: 'Take a part' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.recording.retry).toHaveBeenCalled();
  },
};

/** Its contributor withdrew their consent: no line, no stops, and nothing to start. */
export const Withdrawn: Story = {
  args: {
    contribution: STORY_WITHDRAWN,
    recording: storyOpened(STORY_WITHDRAWN, null),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/This recording is no longer available/)).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Draw/ })).toBeNull();
    await expect(canvas.getByRole('button', { name: /^Use this line/ })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Take a part' })).toBeDisabled();
  },
};

export const AllWalking: Story = {
  args: { recording: storyOpened(STORY_JEEP, STORY_ALL_WALK_DETAIL) },
};

export const Hidden: Story = { args: { contribution: STORY_HIDDEN, showHidden: true } };

/** Nothing said, and no fix good enough to place a ride. */
export const NothingSaid: Story = {
  args: {
    contribution: STORY_UNNAMED,
    recording: storyOpened(STORY_UNNAMED, {
      trail: [],
      hintos: [],
      marks: [],
      parts: [],
    }),
  },
};

/** While the database is asked whether it may still be drawn from. */
export const Starting: Story = { args: { isStarting: true } };
