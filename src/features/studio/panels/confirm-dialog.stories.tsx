import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, fn, userEvent, within } from 'storybook/test';

import { ConfirmDialog } from './confirm-dialog';

const meta = {
  title: 'Features/Studio/ConfirmDialog',
  component: ConfirmDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    question: {
      title: 'Discard this draft?',
      detail: 'What is published stays as it is.',
      confirmLabel: 'Discard draft',
      isDestructive: true,
    },
    onAnswer: fn(),
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A step that can't be undone, in red: the focus starts on Cancel, and Escape is no. */
export const Destructive: Story = {
  play: async ({ canvasElement, args }) => {
    const element = await within(canvasElement).findByRole('dialog', {
      name: 'Discard this draft?',
    });
    const dialog = within(element);
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    // What the browser sends for Escape; a key pressed by script sends none.
    fireEvent(element, new Event('cancel', { cancelable: true }));
    await expect(args.onAnswer).toHaveBeenLastCalledWith(false);
    await userEvent.click(dialog.getByRole('button', { name: 'Discard draft' }));
    await expect(args.onAnswer).toHaveBeenLastCalledWith(true);
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await expect(args.onAnswer).toHaveBeenLastCalledWith(false);
  },
};

/** A step that can be undone, but takes something off the map: violet, the focus on Cancel. */
export const Cautious: Story = {
  args: {
    question: {
      title: 'Unpublish “Tala – SM Fairview”?',
      detail: 'It leaves the public map at the next publish.',
      confirmLabel: 'Unpublish',
      isCautious: true,
    },
  },
  play: async ({ canvasElement, args }) => {
    const element = await within(canvasElement).findByRole('dialog');
    await expect(within(element).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    // A press on the page outside is no; one on the question's words is no answer.
    fireEvent.click(within(element).getByRole('heading'));
    await expect(args.onAnswer).not.toHaveBeenCalled();
    fireEvent.click(element, { clientX: 1, clientY: 1 });
    await expect(args.onAnswer).toHaveBeenLastCalledWith(false);
  },
};

/** A step that removes nothing: it has the focus. */
export const NotDestructive: Story = {
  args: {
    question: {
      title: 'Put back “Tala – SM Fairview”?',
      detail:
        'It returns to the public map at the next publish, if no route or terminal conflicts.',
      confirmLabel: 'Put back',
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole('button', { name: 'Put back' }),
    ).toHaveFocus();
  },
};

/** The title says it all: no detail. */
export const NoDetail: Story = {
  args: {
    question: {
      title: 'Take down hintuan “Sinai Street”?',
      confirmLabel: 'Take down',
      isCautious: true,
    },
  },
};

/** At phone width, with a long name. */
export const PhoneLongContent: Story = {
  globals: { viewport: { value: 'mobile1' } },
  args: {
    question: {
      title: 'Delete “Novaliches Bayan – SM Fairview via Quirino Highway”, northbound?',
      detail: 'Your unapproved changes to this route will be discarded.',
      confirmLabel: 'Delete',
      isDestructive: true,
    },
  },
};
