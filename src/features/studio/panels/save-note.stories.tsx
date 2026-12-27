import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { publishFailed } from './not-published';
import { saveFailure } from './save-failure';
import { SaveNote } from './save-note';

const meta = {
  title: 'Features/Studio/SaveNote',
  component: SaveNote,
  decorators: [
    (Story) => (
      <div className="w-87 bg-para-surface-raised p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: {
    failure: saveFailure('Another route already runs between these two places.'),
    hasDraft: false,
    onTryAgain: fn(),
  },
} satisfies Meta<typeof SaveNote>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A refused save, read out as an alert. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'Another route already runs between these two places.',
    );
  },
};

/** A publish with no answer: Check the map. With a draft stored the footer has Approve in Publish's place, and the words name it. */
export const DraftStored: Story = {
  args: {
    failure: saveFailure(publishFailed(new Error('no signal'))),
    hasDraft: true,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'before you press Approve again',
    );
    await expect(
      within(canvasElement).getByRole('button', { name: 'Check the map' }),
    ).toBeVisible();
  },
};

/** No connection: nothing was sent, and Try again presses the same save. */
export const Offline: Story = {
  args: { failure: saveFailure(new TypeError('Failed to fetch'), true) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('Nothing was saved.');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onTryAgain).toHaveBeenCalledOnce();
  },
};

/** The saves are off again since, a point taken away: Try again is no way round them. */
export const RetryOff: Story = {
  args: { ...Offline.args, isRetryOff: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Try again' })).toBeDisabled();
  },
};

/** Below a tall panel: scrolled into view as it appears, the focus left where it was. */
export const BelowTheFold: Story = {
  decorators: [
    (Story) => (
      <div className="h-60 w-87 overflow-y-auto bg-para-surface-raised p-4 font-sn-pro">
        <div className="h-150" />
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const alert = within(canvasElement).getByRole('alert');
    const box = alert.closest('.overflow-y-auto');
    // The scroll is an effect's, which React runs after the paint: wait for it.
    await waitFor(() => expect(box?.scrollTop ?? 0).toBeGreaterThan(0));
  },
};
