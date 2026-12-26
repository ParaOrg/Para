import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SubjectStatusDialog } from './subject-status-dialog';

const meta = {
  title: 'Features/Studio/SubjectStatusDialog',
  component: SubjectStatusDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    subject: {
      id: 'r1',
      kind: 'route',
      label: 'Cubao Mercury – Remedios',
      status: 'approved',
      revision: 4,
      updatedAt: '2026-11-09T08:00:00Z',
      statusAt: '2026-11-09T08:00:00Z',
    },
    isBusy: false,
    problem: null,
    onAnswer: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof SubjectStatusDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Taking a route down: what it does, Cancel first with the focus, then the act, in red. */
export const TakeDown: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('dialog', { name: 'Take down “Cubao Mercury – Remedios”?' }),
    ).toHaveAccessibleDescription(/leaves the public map at the next publish/);
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.click(canvas.getByRole('button', { name: 'Take down' }));
    await expect(args.onAnswer).toHaveBeenCalledOnce();
  },
};

/** Putting one back. */
export const PutBack: Story = {
  args: { subject: { ...meta.args.subject, status: 'taken_down' } },
};

/** On its way to the database: the act says so, and nothing can be pressed. */
export const Busy: Story = {
  args: { isBusy: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Taking down…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  },
};

/** Not done: why, in the question, which can be answered again. */
export const Refused: Story = {
  args: { problem: 'A route still ends here. Change or take down that route first.' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('A route still ends here.');
    await expect(canvas.getByRole('button', { name: 'Take down' })).toBeEnabled();
  },
};
