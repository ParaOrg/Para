import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { AuthProblem } from './auth-problem';
import { SignInCard } from './sign-in-card';
import type { Captcha } from './use-captcha';

/**
 * The open dialog, to query inside. Found, not got: it opens in an effect, which a built
 * Storybook runs only after the play has begun (install-prompt.stories.tsx).
 */
async function openDialog(canvasElement: HTMLElement) {
  return within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
}

/** No site key: no widget, and every request may go. */
const NO_CHECK: Captcha = {
  siteKey: null,
  round: 0,
  setToken: fn(),
  restart: fn(),
  isReady: true,
  takeToken: () => ({}),
};

/** Cloudflare's check still working: no token yet, so the buttons that send wait. */
const CHECKING: Captcha = { ...NO_CHECK, isReady: false };

const WRONG_PASSWORD: AuthProblem = {
  kind: 'refused',
  message: 'That email and password do not match an account.',
};

/**
 * The card's states, driven by its props. SignIn's own stories (sign-in.stories.tsx) press
 * through it as a person would.
 */
const meta = {
  title: 'Features/Studio/SignInCard',
  component: SignInCard,
  decorators: [
    (Story) => (
      <div className="h-160 bg-para-surface-default">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    title: 'Studio sign in',
    detail: 'For the editors who draw Para’s routes.',
    mode: 'signin',
    email: '',
    password: '',
    isBusy: false,
    isSent: false,
    problem: null,
    captcha: NO_CHECK,
    onEmailChange: fn(),
    onPasswordChange: fn(),
    onModeChange: fn(),
    onSubmit: fn(),
    onSentDone: fn(),
  },
} satisfies Meta<typeof SignInCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 63:6: the front door, empty. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    await expect(canvas.getByRole('link', { name: 'Public map' })).toHaveAttribute('href', '/');
    await expect(canvas.getByRole('button', { name: 'Forgot password' })).toBeEnabled();
  },
};

/** Sent and waiting for Supabase: Signing in…, dimmed. */
export const Loading: Story = {
  args: { email: 'owner@example.com', password: 'hunter22', isBusy: true },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
  },
};

/** Figma 63:132: both fields red, the one message under Password. */
export const WithError: Story = {
  args: { email: 'owner@example.com', password: 'hunter22', problem: WRONG_PASSWORD },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('textbox', { name: 'Email' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(canvas.getByLabelText('Password', { exact: true })).toHaveAccessibleDescription(
      WRONG_PASSWORD.message,
    );
    await expect(canvas.getAllByText(WRONG_PASSWORD.message)).toHaveLength(1);
  },
};

/** No connection: said on a line of its own, the fields as they are. */
export const NoConnection: Story = {
  args: {
    email: 'owner@example.com',
    password: 'hunter22',
    problem: {
      kind: 'offline',
      message: 'No connection to Para. Check your internet, then try again.',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('No connection to Para.');
    await expect(canvas.getByRole('textbox', { name: 'Email' })).not.toHaveAttribute(
      'aria-invalid',
    );
    await expect(canvas.getByLabelText('Password', { exact: true })).not.toHaveAttribute(
      'aria-invalid',
    );
  },
};

/** Too many tries: a wait, on a line of its own. */
export const TooManyTries: Story = {
  args: {
    email: 'owner@example.com',
    password: 'hunter22',
    problem: {
      kind: 'busy',
      message: 'Too many tries for now. Wait a few minutes, then try again.',
    },
  },
};

/** Opened by a reset link that was refused: why, and Forgot password for a new one. */
export const ResetLinkRefused: Story = {
  args: { linkProblem: 'the link has expired or was already used. Ask for a new one.' },
  play: async ({ canvasElement, args }) => {
    const canvas = await openDialog(canvasElement);
    const notice = within(canvas.getByRole('alert'));
    await expect(notice.getByText('Reset link problem')).toBeVisible();
    await userEvent.click(notice.getByRole('button', { name: 'Forgot password' }));
    await expect(args.onModeChange).toHaveBeenCalledWith('forgot');
  },
};

/** Turnstile still checking: Sign in waits, dimmed, until the check passes. */
export const Disabled: Story = {
  args: { email: 'owner@example.com', password: 'hunter22', captcha: CHECKING },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  },
};

/** Over a drawing, at Done in a test session: Sign in to save, and Cancel closes it. */
export const OverADrawing: Story = {
  args: {
    title: 'Sign in to save',
    detail: 'Your drawing stays open behind this. Nothing is lost.',
    onDismiss: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    await expect(canvas.queryByRole('link', { name: 'Public map' })).toBeNull();
  },
};

/** Forgot password: the email the reset link goes to. */
export const ForgotPassword: Story = { args: { mode: 'forgot' } };

/** Forgot password, sending. */
export const ForgotPasswordLoading: Story = {
  args: { mode: 'forgot', email: 'owner@example.com', isBusy: true },
};

/** Forgot password refused: the message under Email, the one field it can be about. */
export const ForgotPasswordError: Story = {
  args: {
    mode: 'forgot',
    email: 'owner@example',
    problem: { kind: 'refused', message: 'That email was not accepted. Check it and try again.' },
  },
};

/** The reset link went. */
export const CheckYourEmail: Story = {
  args: { mode: 'forgot', email: 'owner@example.com', isSent: true },
};

/** A long heading, a long email and a long message: the card grows, the logo keeps its size. */
export const LongContent: Story = {
  args: {
    title: 'Sign in to save Tala – SM Fairview via Quirino Highway and Regalado Avenue',
    email: 'a.very.long.editor.address.for.para@example-organisation.ph',
    linkProblem:
      'this reset link was opened on a different device from the one that asked for it. ' +
      'Open it on the phone or computer you asked from, or ask for a new link here.',
    onDismiss: fn(),
  },
};

/** At phone width: the same card, a sheet at the screen's foot. */
export const Phone: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
