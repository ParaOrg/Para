import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { RecordingPanel } from './recording-panel';

const meta = {
  title: 'Features/Contribute/RecordingPanel',
  component: RecordingPanel,
  args: {
    figures: { elapsedSeconds: 4 * 60, distanceM: 1300 },
    mode: 'ride',
    isPaused: false,
    isLocationLost: false,
    onModeSwitch: fn(),
    onPause: fn(),
    onResume: fn(),
    onFinish: fn(),
    isFolded: false,
    onFoldedChange: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RecordingPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On Lakad, just started: seconds and metres (5469:32422). */
export const Lakad: Story = {
  args: { mode: 'walk', figures: { elapsedSeconds: 42, distanceM: 30 } },
};

/** On Sakay: minutes and kilometres (5469:32419). */
export const Sakay: Story = {};

/** No position comes in (5469:32421): the time still runs, and the mode can still be switched. */
export const NoLocation: Story = {
  args: { isLocationLost: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Lakad' }));
    await expect(args.onModeSwitch).toHaveBeenCalledOnce();
  },
};

/** Paused: Resume and Finish, no mode switch (5469:32420). */
export const Paused: Story = {
  args: { isPaused: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Lakad' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Finish' }));
    await expect(args.onFinish).toHaveBeenCalledOnce();
  },
};

/** The longest a recording may be, a long way out: the figures still fit their thirds. */
export const LongFigures: Story = {
  args: { figures: { elapsedSeconds: 5 * 3600 + 58 * 60, distanceM: 182_400 } },
};

/** Folded away: the mode and the figures (1e, 5448:5892). */
export const Folded: Story = {
  args: { isFolded: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Show the recording card' }));
    await expect(args.onFoldedChange).toHaveBeenCalledWith(false);
  },
};

/** Folded away while paused. */
export const FoldedPaused: Story = { args: { isFolded: true, isPaused: true } };
