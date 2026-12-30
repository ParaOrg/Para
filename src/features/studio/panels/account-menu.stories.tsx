import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { AccountMenu } from './account-menu';

/**
 * The account at the Studio bar's right. Its menu hangs from the bar (the nearest positioned box, and
 * the container its width reads), so the stand-in bar here is both: 56 tall; `phone` makes it 390.
 */
const meta = {
  title: 'Features/Studio/AccountMenu',
  component: AccountMenu,
  decorators: [
    (Story, ctx) => (
      <div className={ctx.parameters.phone ? 'h-80 w-97.5' : 'h-80'}>
        <div className="@container relative flex h-14 items-center justify-end bg-para-surface-default px-4">
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-para-border-default" />
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    email: 'villanueva.sam@example.com',
    routes: 39,
    hotspots: 194,
    onSignIn: fn(),
    onChangePassword: fn(),
    onOpenSettings: fn(),
    onSignOut: fn(),
  },
} satisfies Meta<typeof AccountMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const ACCOUNT = 'Account, villanueva.sam@example.com';

/** Signed in: a person, as a menu button named for the account. */
export const SignedIn: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: ACCOUNT });
    await expect(button).toHaveAttribute('aria-haspopup', 'menu');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  },
};

/** Opened: who is signed in and what is saved name the menu; its three choices. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    const menu = await canvas.findByRole('menu', {
      name: /^Signed in as\s*villanueva\.sam@example\.com\s*39 routes · 194 hotspots$/,
    });
    await expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Change password', 'Settings', 'Sign out']);
    await waitFor(() =>
      expect(within(menu).getByRole('menuitem', { name: 'Change password' })).toHaveFocus(),
    );
    await expect(canvas.getByRole('button', { name: ACCOUNT })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  },
};

/** ↑ opens it on Sign out; ↓ wraps to Change password; Escape closes, focus back on the button. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: ACCOUNT });
    button.focus();
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(canvas.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(canvas.getByRole('menuitem', { name: 'Change password' })).toHaveFocus(),
    );
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('menu')).toBeNull();
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** Change password: the menu closes, focus back on the button, and the dialog is asked for. */
export const ChangePassword: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Change password' }));
    await expect(args.onChangePassword).toHaveBeenCalledOnce();
    await expect(canvas.queryByRole('menu')).toBeNull();
    await waitFor(() => expect(canvas.getByRole('button', { name: ACCOUNT })).toHaveFocus());
  },
};

/** Settings: the menu closes and the window is asked for. */
export const Settings: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Settings' }));
    await expect(args.onOpenSettings).toHaveBeenCalledOnce();
    await expect(canvas.queryByRole('menu')).toBeNull();
  },
};

/** Sign out: the session ends, the button becomes Sign in, and the focus is on it. */
export const SignOut: Story = {
  render: function Render(args) {
    const [email, setEmail] = useState<string | null>(args.email);
    return <AccountMenu {...args} email={email} onSignOut={() => setEmail(null)} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Sign out' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Sign in' })).toHaveFocus());
  },
};

/** Signed out: a Sign in button in its place. */
export const SignedOut: Story = {
  args: { email: null },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Sign in' }));
    await expect(args.onSignIn).toHaveBeenCalledOnce();
  },
};

/** A long email wraps whole in the header rather than losing its end. */
export const LongEmail: Story = {
  args: { email: 'maria.clara.de.los.santos.editor.para.studio@example-transit-cooperative.ph' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Account, maria/ }));
    const menu = await canvas.findByRole('menu');
    await expect(menu.scrollWidth).toBeLessThanOrEqual(menu.clientWidth);
  },
};

/** One route and one hotspot: the counts in the singular. Nothing saved: no counts line. */
export const OneOfEach: Story = {
  args: { routes: 1, hotspots: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    await motionAtRest(canvasElement);
    await expect(canvas.getByText('1 route · 1 hotspot')).toBeVisible();
  },
};

/** On a phone the open menu is the screen's width less 16 each side. */
export const PhoneOpen: Story = {
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: ACCOUNT }));
    await motionAtRest(canvasElement);
    const menu = canvas.getByRole('menu').getBoundingClientRect();
    const bar = canvasElement.querySelector('.relative')?.getBoundingClientRect();
    await expect(Math.round(menu.left - (bar?.left ?? 0))).toBe(16);
    await expect(Math.round((bar?.right ?? 0) - menu.right)).toBe(16);
  },
};
