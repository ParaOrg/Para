import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { ChangePassword } from './change-password';

/**
 * The open dialog, to query inside. Found, not got: it opens in an effect, which a built
 * Storybook runs only after the play has begun (install-prompt.stories.tsx).
 */
async function openDialog(canvasElement: HTMLElement) {
  const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog');
  await motionAtRest(dialog);
  return within(dialog);
}

/** Escape as the browser answers it: a scripted keypress is untrusted, so the play sends `cancel`. */
function pressEscape(canvasElement: HTMLElement) {
  canvasElement.ownerDocument
    .querySelector('dialog[open]')
    ?.dispatchEvent(new Event('cancel', { cancelable: true }));
}

/**
 * Fills the three fields and presses Save password. Callers pass passwords of
 * 8 characters or more, the form's own minimum, so the browser lets it submit.
 */
async function submitPasswords(
  canvas: ReturnType<typeof within>,
  current: string,
  next: string,
  confirm: string,
) {
  await userEvent.type(canvas.getByPlaceholderText('Current password'), current);
  await userEvent.type(canvas.getByPlaceholderText('New password'), next);
  await userEvent.type(canvas.getByPlaceholderText('Confirm new password'), confirm);
  await userEvent.click(canvas.getByRole('button', { name: 'Save password' }));
}

const meta = {
  title: 'Features/Studio/ChangePassword',
  component: ChangePassword,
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
  args: { email: 'owner@example.com', onDone: fn() },
} satisfies Meta<typeof ChangePassword>;

export default meta;
type Story = StoryObj<typeof meta>;

/** From the account menu or Settings: the three fields, the rule under them. */
export const Default: Story = {};

/** ✕ closes it, as Cancel does. */
export const CrossCloses: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click((await openDialog(canvasElement)).getByRole('button', { name: 'Close' }));
    await expect(args.onDone).toHaveBeenCalledOnce();
  },
};

/** Cancel closes it, nothing changed; Escape the same. */
export const Cancelled: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      (await openDialog(canvasElement)).getByRole('button', { name: 'Cancel' }),
    );
    await expect(args.onDone).toHaveBeenCalledOnce();
    pressEscape(canvasElement);
    await expect(args.onDone).toHaveBeenCalledTimes(2);
  },
};

/** The two new passwords differ: refused before anything is sent. */
export const NewPasswordsDiffer: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await submitPasswords(canvas, 'Old-password-1', 'New-password-22', 'New-password-23');
    await expect(canvas.getByPlaceholderText('Confirm new password')).toHaveAccessibleDescription(
      'The two new passwords do not match.',
    );
  },
};

/** The rule is said under the fields, and one without a number is refused before anything is sent. */
export const RuleBroken: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByText('At least 8 characters, with letters and numbers')).toBeVisible();
    await submitPasswords(canvas, 'Old-password-1', 'only-letters', 'only-letters');
    await expect(
      canvas.getByText('Use at least 8 characters, with letters and numbers'),
    ).toBeVisible();
  },
};

/** The new password is the current one: refused before anything is sent. */
export const SameAsCurrent: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await submitPasswords(canvas, 'Same-password-1', 'Same-password-1', 'Same-password-1');
    await expect(
      canvas.getByText('The new password is the same as the current one.'),
    ).toBeVisible();
  },
};

/** At phone width. */
export const Phone: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
