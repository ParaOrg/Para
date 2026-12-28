import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { AuthDialogs } from './auth-dialogs';

/**
 * The open dialog, to query inside. Found, not got: it opens in an effect, which a built
 * Storybook runs only after the play has begun (install-prompt.stories.tsx).
 */
async function openDialog(canvasElement: HTMLElement) {
  const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog');
  await motionAtRest(dialog);
  return within(dialog);
}

const meta = {
  title: 'Features/Studio/AuthDialogs',
  component: AuthDialogs,
  // A modal dialog sits in the top layer, against the viewport, over a map-coloured page. A
  // Phone story sets the viewport (as InstallPrompt's do), not a box.
  decorators: [
    (Story) => (
      <div className="h-160 bg-para-surface-pressed">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    isSigningIn: false,
    onSignInDismiss: fn(),
    resettingFor: null,
    onResetDone: fn(),
    changingPasswordFor: null,
    onPasswordDone: fn(),
  },
} satisfies Meta<typeof AuthDialogs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No flag up, the usual case: nothing over the map. */
export const None: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement.ownerDocument.body).queryByRole('dialog')).toBeNull();
  },
};

/** Sign in, from the bar or asked for at Done: a dialog, so it has Cancel. */
export const SigningIn: Story = {
  args: { isSigningIn: true },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Sign in to save' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
  },
};

/** Asked for at Done: the drawing behind stays. */
export const SigningInOverADrawing: Story = {
  args: { isSigningIn: true, isDrawing: true },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(
      canvas.getByText('Your drawing stays open behind this. Nothing is lost.'),
    ).toBeVisible();
  },
};

/** Someone was signed in and is not any more: it says so, and that the drawing is safe. */
export const SignedOut: Story = {
  args: { isSigningIn: true, isDrawing: true, wasSignedIn: true },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'You were signed out' })).toBeVisible();
    await expect(
      canvas.getByText('Sign in again to save. Your drawing is still here.'),
    ).toBeVisible();
  },
};

/** Back from a reset link: choose a new password. */
export const Resetting: Story = {
  args: { resettingFor: 'editor-1' },
  play: async ({ canvasElement }) => {
    await expect(
      (await openDialog(canvasElement)).getByRole('heading', { name: 'Choose a new password' }),
    ).toBeVisible();
  },
};

/** Back from an invite: set the account's first password. */
export const Invited: Story = {
  args: { resettingFor: 'editor-1', isInvite: true },
  play: async ({ canvasElement }) => {
    await expect(
      (await openDialog(canvasElement)).getByRole('heading', { name: 'Set your password' }),
    ).toBeVisible();
  },
};

/** From the account menu: change it, for the signed-in email. */
export const ChangingPassword: Story = {
  args: { changingPasswordFor: 'owner@example.com' },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Change password' })).toBeVisible();
  },
};

/** At phone width, signing in. */
export const Phone: Story = {
  args: { isSigningIn: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
