import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MapUnavailable } from './map-unavailable';
import { FlagStopButton } from '../screens/flag-stop-button';

const meta = {
  title: 'Features/Contribute/MapUnavailable',
  component: MapUnavailable,
  args: {
    mark: <FlagStopButton isRecording canFlag onFlag={fn()} />,
    onTryAgain: fn(),
  },
  decorators: [
    (Story) => (
      <div className="contribute-page relative h-120 w-[393px] bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MapUnavailable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mid-ride: the notice at the top, and Flag a stop where the map holds it. */
export const Recording: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('The map couldn’t be drawn');
    await expect(canvas.getByRole('button', { name: 'Flag a stop' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onTryAgain).toHaveBeenCalledTimes(1);
  },
};

/** On Start: nothing to flag yet. */
export const OnStart: Story = { args: { mark: null } };
