import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LeaveDialog } from './leave-dialog';
import { leaveWords } from './leave-words';

const newRoute = { controlPoints: Array.from({ length: 7 }), area: null };
const unsaved = { routeId: null, directionId: null };

const meta = {
  title: 'Features/Studio/LeaveDialog',
  component: LeaveDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    words: leaveWords({ ...newRoute, target: unsaved }),
    onSave: fn(),
    onKeep: fn(),
    onDiscard: fn(),
  },
} satisfies Meta<typeof LeaveDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new route: all of it would go, and the three ways out. */
export const NewRoute: Story = {
  play: async ({ canvasElement, args }) => {
    const dialog = within(
      await within(canvasElement).findByRole('dialog', { name: 'Discard this route?' }),
    );
    await expect(
      dialog.getByText('What you drew is not saved yet. It can’t be brought back.'),
    ).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Save as draft' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
    await userEvent.click(dialog.getByRole('button', { name: 'Keep drawing' }));
    await expect(args.onKeep).toHaveBeenCalledOnce();
    await userEvent.click(dialog.getByRole('button', { name: 'Discard' }));
    await expect(args.onDiscard).toHaveBeenCalledOnce();
  },
};

/** Nothing drawn can't be saved: Save as draft is not offered. */
export const TooShortToSave: Story = {
  args: {
    words: leaveWords({ controlPoints: [], area: null, target: unsaved }),
    onSave: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('dialog', { name: 'Discard this route?' });
    await expect(
      canvas.getByText('What you filled in is not saved yet. It can’t be brought back.'),
    ).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Save as draft' })).toBeNull();
  },
};

/** A saved direction opened to edit: only the changes go. */
export const SavedDirection: Story = {
  args: {
    words: leaveWords({ ...newRoute, target: { routeId: 'a', directionId: 'b' } }),
  },
};

/** At phone width. */
export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
