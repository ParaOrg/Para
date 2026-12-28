import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { LeaveDialog } from './leave-dialog';
import { leaveWords } from './leave-words';

const newRoute = { controlPoints: Array.from({ length: 7 }), metres: 2640, area: null };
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
    await motionAtRest(canvasElement);
    await expect(dialog.getByText('7 points and 2.6 km, not saved yet.')).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Save as draft' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
    await userEvent.click(dialog.getByRole('button', { name: 'Keep drawing' }));
    await expect(args.onKeep).toHaveBeenCalledOnce();
    await userEvent.click(dialog.getByRole('button', { name: 'Discard' }));
    await expect(args.onDiscard).toHaveBeenCalledOnce();
  },
};

/** One point can't be saved: Save as draft is not offered. */
export const TooShortToSave: Story = {
  args: {
    words: leaveWords({ controlPoints: [1], metres: 0, area: null, target: unsaved }),
    onSave: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('dialog', { name: 'Discard this route?' });
    await motionAtRest(canvasElement);
    await expect(canvas.getByText('1 point, not saved yet.')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Save as draft' })).toBeNull();
  },
};

/** Only the form is filled in. */
export const NothingDrawn: Story = {
  args: { words: leaveWords({ controlPoints: [], metres: 0, area: null, target: unsaved }) },
};

/** A new hotspot. */
export const Hotspot: Story = {
  args: {
    words: leaveWords({
      controlPoints: Array.from({ length: 6 }),
      metres: 0,
      area: { hotspotId: null, kind: 'hintuan' },
    }),
  },
};

/** A saved direction opened to edit: only the changes go. */
export const SavedDirection: Story = {
  args: {
    words: leaveWords({ ...newRoute, target: { routeId: 'a', directionId: 'b' } }),
  },
};

/** Opened from the toolbar, whose bar lets every press through to the map: it takes its own. */
export const FromTheToolbar: Story = {
  decorators: [
    (Story) => (
      <div className="pointer-events-none">
        <Story />
      </div>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Discard' }));
    await expect(args.onDiscard).toHaveBeenCalled();
  },
};

/** At phone width: one under the other, Discard last. */
export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
