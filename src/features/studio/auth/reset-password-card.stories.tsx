import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { ResetPasswordCard } from './reset-password-card';

/**
 * The open dialog, to query inside. Found, not got: it opens in an effect, which a built
 * Storybook runs only after the play has begun (install-prompt.stories.tsx).
 */
async function openDialog(canvasElement: HTMLElement) {
  return within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
}

/**
 * The new-password card's states, driven by its props. ResetPassword's own stories
 * (reset-password.stories.tsx) press through it as a person would.
 */
const meta = {
  title: 'Features/Studio/ResetPasswordCard',
  component: ResetPasswordCard,
  decorators: [
    (Story) => (
      <div className="h-160 bg-para-surface-default">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    isInvite: false,
    password: '',
    confirm: '',
    isBusy: false,
    error: null,
    problem: null,
    onPasswordChange: fn(),
    onConfirmChange: fn(),
    onSubmit: fn(),
    onSkip: fn(),
  },
} satisfies Meta<typeof ResetPasswordCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 63:686: back from a reset link. */
export const Default: Story = {};

/** Sent and waiting for Supabase: Saving…, dimmed. */
export const Loading: Story = {
  args: { password: 'New-password-22', confirm: 'New-password-22', isBusy: true },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  },
};

/** The password breaks the rule: the message under New password. */
export const RuleError: Story = {
  args: {
    password: 'only-letters',
    confirm: 'only-letters',
    error: { field: 'password', message: 'Use at least 8 characters, with letters and numbers' },
  },
};

/** The two differ: the message under Confirm new password. */
export const PasswordsDiffer: Story = {
  args: {
    password: 'New-password-22',
    confirm: 'New-password-23',
    error: { field: 'confirm', message: 'The two passwords do not match.' },
  },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(
      canvas.getByLabelText('Confirm new password', { exact: true }),
    ).toHaveAccessibleDescription('The two passwords do not match.');
  },
};

/** No connection: on a line of its own, neither field marked wrong. */
export const NoConnection: Story = {
  args: {
    password: 'New-password-22',
    confirm: 'New-password-22',
    problem: {
      kind: 'offline',
      message: 'No connection to Para. Check your internet, then try again.',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('No connection to Para.');
    await expect(
      canvas.getByLabelText('Confirm new password', { exact: true }),
    ).not.toHaveAttribute('aria-invalid');
  },
};

/** Back from an invite: the account's first password, with no Skip. */
export const Invite: Story = { args: { isInvite: true } };

/** The invite's longer words and a long message, at phone width: the card grows. */
export const LongContent: Story = {
  args: {
    isInvite: true,
    password: 'New-password-22',
    confirm: 'New-password-22',
    problem: {
      kind: 'other',
      message:
        'That did not go through. Try again in a moment, or ask for a new link from the sign-in.',
    },
  },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
