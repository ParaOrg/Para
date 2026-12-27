import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { Fix } from '@/features/routes/model/ride-recording';

import { SaveForm } from './save-form';
import { waitForHeadingFocus } from '../common/heading-focus-play';
import { trailOf } from '../recorder/recording-rules';
import { RIDE_LIMIT_MS } from '../recorder/ride-limit';
import { RECORDING_VERSION, type Recording } from '../storage/recording-schema';

const STARTED = Date.UTC(2026, 0, 25, 1, 0);
const MINUTE = 60_000;
/** 14 minutes walked east, then 58 ridden north, a fix a minute. */
const FIXES: readonly Fix[] = Array.from({ length: 73 }, (_, minute) => ({
  time: STARTED + minute * MINUTE,
  at: [121.05 + Math.min(minute, 14) * 0.0006, 14.62 + Math.max(0, minute - 14) * 0.0025],
  accuracyM: 8,
}));
const MODES: Recording['modes'] = [
  { time: STARTED, to: 'walk' },
  { time: STARTED + 14 * MINUTE, to: 'ride' },
];
const MARKS = [
  { time: STARTED + 30 * MINUTE, note: 'Tapat ng 7-Eleven, may waiting shed' },
  { time: STARTED + 50 * MINUTE },
];

const RECORDING: Recording = {
  version: RECORDING_VERSION,
  id: 'ride',
  status: 'stopped',
  startedAt: STARTED,
  stoppedAt: STARTED + 72 * MINUTE,
  savedAt: null,
  gaps: [],
  modes: MODES,
  marks: MARKS,
  startPointName: '',
  endPointName: '',
  description: '',
  rideKind: null,
};

const meta = {
  title: 'Features/Contribute/SaveForm',
  component: SaveForm,
  args: {
    recording: RECORDING,
    fixes: FIXES,
    figures: { elapsedSeconds: 72 * 60, distanceM: 16_400 },
    stopNotes: {
      marks: MARKS,
      trail: trailOf(FIXES, MODES, MARKS),
      onNoteMark: fn(),
      onDeleteMark: fn(),
    },
    limitStage: 'clear',
    onKeepRecording: fn(),
    onSave: fn(),
    onDiscard: fn(),
  },
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SaveForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** As it opens (3a, 5449:7739): nothing need be said, and a save is one tap. */
export const Opens: Story = {
  play: async ({ canvasElement, args }) => {
    await waitForHeadingFocus(canvasElement);
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Save recording' }));
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
};

/** Every row said, each from its own sheet: the rows show it, and the save keeps it. */
export const Filled: Story = {
  play: async ({ canvasElement, args }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Start and end|→/ }));
    const start = canvas.getByLabelText('Start point name');
    await userEvent.clear(start);
    await userEvent.type(start, 'Cubao');
    const end = canvas.getByLabelText('End point name');
    await userEvent.clear(end);
    await userEvent.type(end, 'SM Fairview');
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await userEvent.click(canvas.getByRole('button', { name: /^What did you ride/ }));
    await userEvent.click(canvas.getByRole('radio', { name: 'Jeep' }));
    await userEvent.click(canvas.getByRole('button', { name: /^Fare/ }));
    await userEvent.type(canvas.getByLabelText('What you paid, in pesos'), '13.50');
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await userEvent.click(canvas.getByRole('button', { name: /^Description/ }));
    await userEvent.type(canvas.getByRole('textbox'), 'Via Commonwealth');
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save recording' }));
    await expect(args.onSave).toHaveBeenCalledWith({
      startPointName: 'Cubao',
      endPointName: 'SM Fairview',
      description: 'Via Commonwealth',
      rideKind: 'Jeep',
      farePhp: 13.5,
    });
  },
};

/** "What did you ride?" (3b, 5449:7983): a tile for each ride. */
export const RideSheet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^What did you ride/ }));
    const sheet = canvas.getByRole('dialog', { name: 'What did you ride?' });
    await expect(within(sheet).getAllByRole('radio')).toHaveLength(7);
  },
};

/** A fare it cannot read (3c, 5449:8097): Done says what it takes, and the sheet stays. */
export const FareError: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Fare/ }));
    const field = canvas.getByLabelText('What you paid, in pesos');
    await userEvent.type(field, '2500');
    await expect(field).toHaveValue('₱2500');
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await expect(canvas.getByText(/Enter an amount from ₱0 to ₱2,000/)).toBeInTheDocument();
    await expect(field).toHaveFocus();
  },
};

/** The sheet closed on a fare it cannot read: the row says so, and the ride saves without one. */
export const FareUnread: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Fare/ }));
    await userEvent.type(canvas.getByLabelText('What you paid, in pesos'), '2500');
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    const row = canvas.getByRole('button', { name: /^Fare/ });
    await expect(row).toHaveTextContent('This fare can’t be saved. Tap to fix it.');
    await userEvent.click(canvas.getByRole('button', { name: 'Save recording' }));
    await expect(args.onSave).toHaveBeenCalledWith(
      expect.not.objectContaining({ farePhp: expect.anything() }),
    );
  },
};

/** The names of the ride's two ends. */
export const NamesSheet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Start and end|→/ }));
    await expect(canvas.getByRole('dialog', { name: 'Start and end' })).toBeInTheDocument();
  },
};

/** The description. */
export const DescriptionSheet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Description/ }));
    await expect(canvas.getByRole('dialog', { name: 'Description' })).toBeInTheDocument();
  },
};

/** Discard asks first (3f, 5449:8815), focus on the safe answer, which is back to the form. */
export const DiscardAsked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    const question = canvas.getByRole('alertdialog', { name: 'Discard this recording?' });
    await expect(within(question).getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await expect(args.onDiscard).not.toHaveBeenCalled();
  },
};

/** Stopped at the longest a ride may be (2c, 5449:7516): it cannot go on, so there is no Resume. */
export const StoppedAtLimit: Story = {
  args: {
    recording: { ...RECORDING, stoppedAt: STARTED + RIDE_LIMIT_MS, marks: [] },
    figures: { elapsedSeconds: 6 * 3600, distanceM: 52_600 },
    stopNotes: { marks: [], trail: trailOf(FIXES, MODES, []) },
    limitStage: 'ended',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Stopped at 6 hours')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Resume' })).toBeNull();
    // Nothing to open: the row only says None.
    await expect(canvas.queryByRole('button', { name: /^Flagged stops/ })).toBeNull();
  },
};

/** The phone could not keep part of the recording, and never had a position: no map to show. */
export const PointsLost: Story = {
  args: {
    recording: { ...RECORDING, failedFixWrites: 5, marks: [] },
    fixes: [],
    stopNotes: { marks: [], trail: trailOf([], MODES, []) },
  },
};

/** The form with one flagged stop that can really be deleted. */
function SaveFormWithOneStop(props: ComponentProps<typeof SaveForm>) {
  const [marks, setMarks] = useState(MARKS.slice(0, 1));
  return (
    <SaveForm
      {...props}
      stopNotes={{
        ...props.stopNotes,
        marks,
        onDeleteMark: (time) => setMarks((kept) => kept.filter((mark) => mark.time !== time)),
      }}
    />
  );
}

/** The last stop deleted on Stops notes: back on the form its row says None, focus on the heading. */
export const LastStopDeleted: Story = {
  render: (args) => <SaveFormWithOneStop {...args} />,
  play: async ({ canvasElement }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Flagged stops/ }));
    await userEvent.click(canvas.getByRole('button', { name: 'Stop 1 on the map' }));
    const popup = canvas.getByRole('dialog', { name: 'Stop 1 on the map' });
    await userEvent.click(within(popup).getByRole('button', { name: 'Delete' }));
    const question = canvas.getByRole('alertdialog', { name: 'Delete this stop?' });
    await userEvent.click(within(question).getByRole('button', { name: 'Delete' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Go back' }));
    await expect(canvas.queryByRole('button', { name: /^Flagged stops/ })).toBeNull();
    await expect(canvas.getByRole('heading', { name: 'Save recording' })).toHaveFocus();
  },
};
