import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { StandingToasts } from '@/shared/ui/standing-toasts';

import { boxesLeftToasts } from './boxes-left-toasts';
import type { BoxesLeftState } from './use-boxes-left';
import type { BoxLeft } from '../data/boxes-left';

function BoxesLeft(state: BoxesLeftState) {
  return <StandingToasts toasts={boxesLeftToasts(state)} />;
}

const box = (name: string, why: BoxLeft['why']): BoxLeft => ({
  id: name,
  name,
  why,
  again: { check: [name], place: [name] },
});

const meta = {
  title: 'Features/Studio/BoxesLeftToasts',
  component: BoxesLeft,
  // A phone's screen: the toast floats at its top (transform-gpu holds the fixed toast inside).
  decorators: [
    (Story) => (
      <div className="h-100 w-97.5 transform-gpu bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
  args: { left: [box('Philcoa 2', 'failed')], saying: 1, isUpdated: false, onRetry: fn() },
} satisfies Meta<typeof BoxesLeft>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A box whose publish did not go through: Try again redoes it. */
export const Failed: Story = {
  play: async ({ args, canvasElement }) => {
    const button = await within(canvasElement).findByRole('button', { name: 'Try again' });
    await userEvent.click(button);
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

/** The editor's own draft: its publish updates it, so there is nothing to try. */
export const OwnDraft: Story = {
  args: { left: [box('Philcoa 2', 'draft')] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('toast')).toBeVisible());
    await expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull();
  },
};

/** Several boxes: a line each. */
export const Several: Story = {
  args: {
    left: [
      box('Philcoa 1', 'draft'),
      box('Philcoa 2', 'others-draft'),
      box('Philcoa underpass to Memorial Circle', 'failed'),
    ],
  },
};

/** The place could not be read after the publish. */
export const NotChecked: Story = { args: { left: [box('Philcoa', 'unchecked')] } };

/** Try again worked. */
export const Updated: Story = { args: { left: [], isUpdated: true } };

/** Nothing left: nothing said. */
export const Nothing: Story = { args: { left: [] } };
