import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RecordingScreen } from './recording-screen';
import { POSITION_LOST_PROBLEM } from '../notices/recorder-problems';
import { StopNotePill } from '../stop-notes/stop-note-pill';

const meta = {
  title: 'Features/Contribute/RecordingScreen',
  component: RecordingScreen,
  args: {
    figures: { elapsedSeconds: 26 * 60 + 40, distanceM: 5900 },
    mode: 'ride',
    isPaused: false,
    shouldFocusPause: false,
    onPause: fn(),
    onResume: fn(),
    onModeSwitch: fn(),
    onFinish: fn(),
    isLimitNear: false,
    locationProblem: null,
    isSakayAsked: false,
    onStayOnLakad: fn(),
    isFolded: false,
    onFoldedChange: fn(),
    onOpenCredits: fn(),
    creditsButtonRef: { current: null },
  },
  // A phone over a map-coloured box. The right-hand column (Flag a stop, the map's style and the
  // locator) is the page's, not drawn here.
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RecordingScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On Lakad, just started. */
export const Lakad: Story = {
  args: { mode: 'walk', figures: { elapsedSeconds: 42, distanceM: 30 } },
};

/** On Sakay. */
export const Sakay: Story = {};

/** Paused: Resume and Finish, the edges in neutral/900. */
export const Paused: Story = { args: { isPaused: true } };

/** The card folded away. */
export const Folded: Story = { args: { isFolded: true } };

/** No position comes in: said over the card, the time still running (1f, 5448:5990). */
export const NoLocation: Story = { args: { locationProblem: POSITION_LOST_PROBLEM } };

/** Moving as a vehicle does while on Lakad (2a, 5448:8315). */
export const SwitchToSakay: Story = {
  args: { mode: 'walk', isSakayAsked: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Switch to Sakay' }));
    await expect(args.onModeSwitch).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Stay on Lakad' }));
    await expect(args.onStayOnLakad).toHaveBeenCalledOnce();
    // The answer takes the question away: focus goes to the screen's heading, not to nothing.
    await expect(canvas.getByRole('heading', { name: 'Recording a route' })).toHaveFocus();
  },
};

/** Half an hour is left of the longest a recording may be (2b, 5448:8445). Keep going puts it away. */
export const NearTheLimit: Story = {
  args: { isLimitNear: true, figures: { elapsedSeconds: 5.5 * 3600, distanceM: 48_200 } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Finish now' }));
    await expect(args.onFinish).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Keep going' }));
    await expect(canvas.queryByText('30 minutes left')).toBeNull();
    await expect(canvas.getByRole('heading', { name: 'Recording a route' })).toHaveFocus();
  },
};

/** A stop just flagged: its note's pill has the prompt's place for its five seconds. */
export const JustFlagged: Story = {
  args: {
    isLimitNear: true,
    pill: <StopNotePill onOpen={fn()} onGone={fn()} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: /^Add a stop note/ })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Keep going' })).toBeNull();
  },
};
