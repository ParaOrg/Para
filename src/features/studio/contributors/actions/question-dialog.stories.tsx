import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test';

import { BlockQuestion } from './block-question';
import { DeleteQuestion } from './delete-question';
import { HideQuestion } from './hide-question';
import { QuestionDialog } from './question-dialog';
import { STORY_JEEP } from '../contributor-story-data';
import { WithStoryPhone } from '../with-story-phone';

const meta = {
  title: 'Features/Studio/QuestionDialog',
  component: QuestionDialog,
  args: {
    title: 'Hide this recording?',
    detail: 'For one that is no use.',
    cancelLabel: 'Cancel',
    confirmLabel: 'Hide recording',
    runningLabel: 'Hiding…',
    confirmVariant: 'primary',
    onCancel: fn(),
    onConfirm: fn(() => Promise.resolve()),
  },
  decorators: [
    (Story) => (
      <WithStoryPhone>
        <Story />
      </WithStoryPhone>
    ),
  ],
} satisfies Meta<typeof QuestionDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens on its reason, which may be left empty. */
export const Hide: Story = {
  render: ({ onCancel }) => (
    <HideQuestion
      contributionId={STORY_JEEP.id}
      onCancel={onCancel}
      onHidden={fn()}
      onFailed={fn()}
    />
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('dialog', { name: 'Hide this recording?' });
    const reason = canvas.getByLabelText('Why hide it? (optional)');
    await expect(reason).toHaveFocus();
    await userEvent.type(reason, 'A test');
    await expect(reason).toHaveValue('A test');
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onCancel).toHaveBeenCalled();
  },
};

/** Opens on Keep it, the answer that loses nothing. */
export const Delete: Story = {
  render: ({ onCancel }) => (
    <DeleteQuestion
      contributionId={STORY_JEEP.id}
      onCancel={onCancel}
      onDeleted={fn()}
      onFailed={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('dialog', { name: 'Delete this recording from Para?' });
    await expect(canvas.getByRole('button', { name: 'Keep it' })).toHaveFocus();
  },
};

export const Block: Story = {
  render: ({ onCancel }) => (
    <BlockQuestion
      contributorId={STORY_JEEP.contributorId ?? ''}
      phoneCode="a697d4"
      sent={4}
      onCancel={onCancel}
      onBlocked={fn()}
    />
  ),
};

/**
 * While it runs, it can be neither cancelled nor confirmed again: Cancel, Escape and a second press
 * do nothing, so how it ended is always said.
 */
export const Running: Story = {
  args: { onConfirm: fn(() => new Promise<void>(() => undefined)) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const dialog = await canvas.findByRole<HTMLDialogElement>('dialog');
    const confirm = canvas.getByRole('button', { name: 'Hide recording' });
    confirm.focus();
    // Both before React has drawn the button again.
    confirm.click();
    confirm.click();
    await waitFor(() => expect(confirm).toHaveTextContent('Hiding…'));
    await expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await expect(confirm).toHaveFocus();
    const cancel = canvas.getByRole('button', { name: 'Cancel' });
    await expect(cancel).toHaveAttribute('aria-disabled', 'true');
    await fireEvent.click(cancel);
    await fireEvent(dialog, new Event('cancel', { cancelable: true }));
    // As a browser closes it at a second Escape, asking no one.
    dialog.close();
    await waitFor(() => expect(dialog.open).toBe(true));
    await expect(args.onCancel).not.toHaveBeenCalled();
    await expect(args.onConfirm).toHaveBeenCalledTimes(1);
  },
};

const failing = () =>
  Promise.reject(new Error('The recording was not hidden: the network dropped.'));

function QuestionWithNote(args: ComponentProps<typeof QuestionDialog>) {
  const [value, setValue] = useState('A test');
  return (
    <QuestionDialog
      {...args}
      note={{ label: 'Why hide it? (optional)', value, onChange: setValue }}
    />
  );
}

/** The last try failed: it says why, keeps the note, and may be tried again or cancelled. */
export const Failed: Story = {
  args: { confirmVariant: 'error', onConfirm: fn(failing) },
  render: (args) => <QuestionWithNote {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('dialog');
    const confirm = canvas.getByRole('button', { name: 'Hide recording' });
    await userEvent.click(confirm);
    await expect(await canvas.findByRole('alert')).toBeVisible();
    await expect(canvas.getByLabelText('Why hide it? (optional)')).toHaveValue('A test');
    await waitFor(() => expect(confirm).toHaveAttribute('aria-disabled', 'false'));
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalledTimes(2);
    await expect(await canvas.findByRole('alert')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onCancel).toHaveBeenCalledTimes(1);
  },
};
