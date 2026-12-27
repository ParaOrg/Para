import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { StaleNotice } from './stale-notice';

const meta = {
  title: 'Features/Studio/RecordingsStaleNotice',
  component: StaleNotice,
  args: {
    words: 'Reading this again failed, so it may be out of date.',
    isReading: false,
    onRetry: fn(),
  },
  decorators: [
    (Story) => (
      <div
        role="region"
        aria-label="Recordings"
        className="flex w-96 flex-col gap-4 p-4 font-sn-pro"
      >
        <Story />
        <h2 tabIndex={-1} className="text-xl/7 font-bold text-para-text-primary">
          Recordings
        </h2>
      </div>
    ),
  ],
} satisfies Meta<typeof StaleNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Asked for again: the button keeps the focus, and asks no more until that has ended. */
export const Reading: Story = {
  args: { isReading: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Reading again…');
    canvas.getByRole('button', { name: 'Try again' }).click();
    await expect(args.onRetry).not.toHaveBeenCalled();
  },
};

/** Read again, the notice goes, and the focus with it to the heading under it. */
export const ReadAgain: Story = {
  render: function ReadAgain(args) {
    const [isShown, setIsShown] = useState(true);
    return isShown ? <StaleNotice {...args} onRetry={() => setIsShown(false)} /> : <></>;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'Recordings' })).toHaveFocus());
  },
};
