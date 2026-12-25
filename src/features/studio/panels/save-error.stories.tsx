import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { SaveError } from './save-error';

const meta = {
  title: 'Features/Studio/SaveError',
  component: SaveError,
  decorators: [
    (Story) => (
      <div className="w-87 bg-bg-surface p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: {
    message: 'Pick the place at each end. The route is named after them.',
    hasDraft: false,
  },
} satisfies Meta<typeof SaveError>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A refused save, read out as an alert. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'Pick the place at each end. The route is named after them.',
    );
  },
};

/** With a draft stored the footer has Approve in Publish's place, and the words name it. */
export const DraftStored: Story = {
  args: {
    message:
      'Saved as a draft. Para could not say whether it was published (no signal). Check the map before you press Publish again: it may be there already.',
    hasDraft: true,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'before you press Approve again',
    );
  },
};

/** Below a tall panel: scrolled into view as it appears, the focus left where it was. */
export const BelowTheFold: Story = {
  decorators: [
    (Story) => (
      <div className="h-60 w-87 overflow-y-auto bg-bg-surface p-4 font-sn-pro">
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
