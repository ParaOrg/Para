import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SignOutEverywhere } from './sign-out-everywhere';

/** The open dialog, to query inside: found, not got, as it opens in an effect. */
async function openDialog(canvasElement: HTMLElement) {
  return within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
}

const meta = {
  title: 'Features/Studio/SignOutEverywhere',
  component: SignOutEverywhere,
  decorators: [
    (Story) => (
      <div className="h-160 bg-para-surface-pressed">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { signOut: fn(() => Promise.resolve(true)), onClose: fn() },
} satisfies Meta<typeof SignOutEverywhere>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 82:1777: asked first, and Cancel signs nobody out. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = await openDialog(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
    await expect(args.signOut).not.toHaveBeenCalled();
  },
};

/** On its way: Signing out…, dimmed. */
export const SigningOut: Story = {
  args: { signOut: fn(() => new Promise<boolean>(() => undefined)) },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out everywhere' }));
    await expect(canvas.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  },
};

/** It could not: the question stays, saying so, to be tried again. */
export const Failed: Story = {
  args: { signOut: fn(() => Promise.resolve(false)) },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out everywhere' }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent('You’re still signed in.');
    await expect(canvas.getByRole('button', { name: 'Sign out everywhere' })).toBeEnabled();
  },
};
