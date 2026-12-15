import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { AccountMenu } from '@/features/studio';
import { cn } from '@/shared/utils/cn';

import { StudioTopBar } from './studio-top-bar';

const ACCOUNT_ARGS = {
  email: 'villaralvorovic2@gmail.com',
  routes: 39,
  hotspots: 194,
  onSignIn: fn(),
  onChangePassword: fn(),
  onSignOut: fn(),
};

/**
 * The Studio bar, across the whole window over the map (the grey). Its phone layout reads its own
 * width, so a phone story is a box of the phone's width (the `phone` parameter, its width class),
 * the viewport set too, for a look in the browser.
 */
const meta = {
  title: 'App/Studio/StudioTopBar',
  component: StudioTopBar,
  decorators: [
    (Story, ctx) => (
      <div className={cn('flex h-160 flex-col', ctx.parameters.phone)}>
        <Story />
        <div className="flex-1 bg-surface-quaternary" />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    value: 'playground',
    onChange: fn(),
    account: <AccountMenu {...ACCOUNT_ARGS} />,
  },
} satisfies Meta<typeof StudioTopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A computer: "Para Studio" at the left, the switch centred, the account at the right. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    const group = canvas.getByRole('radiogroup', { name: 'Studio view' }).getBoundingClientRect();
    await expect(canvas.getByRole('link', { name: 'Para Studio' })).toHaveAttribute(
      'href',
      '/studio/',
    );
    await expect(bar.height).toBe(56);
    await expect(Math.abs(group.left + group.width / 2 - (bar.left + bar.width / 2))).toBeLessThan(
      1,
    );
    await expect(canvas.queryByRole('button', { name: /^Studio view/ })).toBeNull();
  },
};

/** The OSM routes page under the bar: the same bar, OSM routes current. */
export const OsmRoutes: Story = {
  args: { value: 'osm-routes' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('radio', { name: 'OSM routes' })).toBeChecked();
  },
};

/** The account menu open, hanging 8 under the bar, its right edge on the button's. */
export const AccountMenuOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Account, villaralvorovic2@gmail.com' });
    await userEvent.click(button);
    const menu = (await canvas.findByRole('menu')).getBoundingClientRect();
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    await expect(Math.round(menu.top - bar.bottom)).toBe(8);
    await expect(Math.round(menu.right)).toBe(Math.round(button.getBoundingClientRect().right));
    await expect(Math.round(menu.width)).toBe(280);
  },
};

/** A long email: the button stays one letter; the menu wraps the address whole. */
export const LongEmail: Story = {
  args: {
    account: (
      <AccountMenu
        {...ACCOUNT_ARGS}
        email="maria.clara.de.los.santos.editor.para.studio@example-transit-cooperative.ph"
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Account, maria/ }));
  },
};

/** Signed out (a session ended in the workshop): Sign in in the account's place. */
export const SignedOut: Story = {
  args: { account: <AccountMenu {...ACCOUNT_ARGS} email={null} /> },
};

/** A 390 px phone: "Studio", the views menu beside it, the account; 52 under the status bar. */
export const Phone: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('banner').getBoundingClientRect().height).toBe(52);
    await expect(canvas.getByRole('button', { name: 'Studio view, Playground' })).toBeVisible();
    await expect(canvas.queryByRole('radiogroup')).toBeNull();
  },
};

/** On a phone the views menu open, under the bar. */
export const PhoneViewsMenuOpen: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Studio view, Playground' }));
    await expect(await canvas.findByRole('menu', { name: 'Studio view' })).toBeVisible();
  },
};

/** On a phone the account menu open: the screen's width less 16 each side. */
export const PhoneAccountMenuOpen: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Account, villaralvorovic2@gmail.com' }),
    );
    const menu = (await canvas.findByRole('menu')).getBoundingClientRect();
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    await expect(Math.round(menu.left - bar.left)).toBe(16);
    await expect(Math.round(bar.right - menu.right)).toBe(16);
  },
};

/**
 * The narrowest phones, Contributors current, the longest label: the views button's label gives
 * way to an ellipsis, so the brand and the account stay whole inside the bar.
 */
async function playFitsTheBar(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const bar = canvas.getByRole('banner').getBoundingClientRect();
  const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
  const views = canvas
    .getByRole('button', { name: 'Studio view, Contributors' })
    .getBoundingClientRect();
  const account = canvas
    .getByRole('button', { name: 'Account, villaralvorovic2@gmail.com' })
    .getBoundingClientRect();
  await expect(brand.left).toBeGreaterThanOrEqual(bar.left + 16);
  await expect(views.left).toBeGreaterThanOrEqual(brand.right);
  await expect(account.left).toBeGreaterThanOrEqual(views.right);
  await expect(account.right).toBeLessThanOrEqual(bar.right - 16);
}

// Storybook's own phones are 320 and 414 wide: a 360 one for this story.
const PHONE_360 = {
  phone360: { name: 'Phone 360', styles: { width: '360px', height: '800px' }, type: 'mobile' },
};

export const Phone360: Story = {
  args: { value: 'contributors' },
  parameters: { phone: 'w-90', viewport: { options: PHONE_360 } },
  globals: { viewport: { value: 'phone360', isRotated: false } },
  play: async ({ canvasElement }) => playFitsTheBar(canvasElement),
};

export const Phone320: Story = {
  args: { value: 'contributors' },
  parameters: { phone: 'w-80' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => playFitsTheBar(canvasElement),
};
