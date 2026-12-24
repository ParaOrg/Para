import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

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
    error: null,
    cancelLabel: 'Cancel',
    confirmLabel: 'Hide recording',
    confirmVariant: 'primary',
    isPending: false,
    onCancel: fn(),
    onConfirm: fn(),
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
    <HideQuestion contributionId={STORY_JEEP.id} onCancel={onCancel} onHidden={fn()} />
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
    <DeleteQuestion contributionId={STORY_JEEP.id} onCancel={onCancel} onDeleted={fn()} />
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

export const Pending: Story = { args: { confirmLabel: 'Hiding…', isPending: true } };

/** The last try failed: it says why, and may be tried again. */
export const Failed: Story = {
  args: {
    error: 'The recording was not hidden: the network dropped.',
    confirmVariant: 'error',
  },
  render: function Failed(args) {
    const [value, setValue] = useState('A test');
    return (
      <QuestionDialog
        {...args}
        note={{ label: 'Why hide it? (optional)', value, onChange: setValue }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('alert')).toBeVisible();
  },
};
