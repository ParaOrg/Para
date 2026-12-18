import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { APP_TAB_HREF, APP_TAB_LABEL, APP_TABS, type AppTab } from '@/shared/config/app-tabs';

import { AppTabIcon } from './app-tab-icon';
import { TabBar, type TabBarItem } from './tab-bar';

/** The app's tabs as a page draws them with `marked` showing: the others link to their pages. */
const appTabs = (marked: AppTab): TabBarItem[] =>
  APP_TABS.map((tab) => ({
    name: tab,
    label: APP_TAB_LABEL[tab],
    icon: <AppTabIcon tab={tab} />,
    href: tab === marked ? undefined : APP_TAB_HREF[tab],
  }));

const meta = {
  title: 'Shared/UI/TabBar',
  component: TabBar,
  // A phone's width, over a quiet ground as the map would be.
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
  args: { items: appTabs('map'), marked: 'map' },
} satisfies Meta<typeof TabBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The public map's: Map marked, Record and Account links to the contributor page. */
export const OnMap: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Map', { selector: '[aria-current="page"]' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Record' })).toHaveAttribute(
      'href',
      '/contribute/',
    );
    await expect(canvas.getByRole('link', { name: 'Account' })).toHaveAttribute(
      'href',
      '/contribute/#profile',
    );
  },
};

/** Record marked. */
export const OnRecord: Story = { args: { items: appTabs('record'), marked: 'record' } };

/** Account marked. */
export const OnAccount: Story = { args: { items: appTabs('account'), marked: 'account' } };

/** A tab for a screen of the same page is a button; the marked one may still go somewhere. */
export const WithButtons: Story = {
  args: {
    marked: 'account',
    items: [
      { name: 'map', label: 'Map', icon: <AppTabIcon tab="map" />, href: '/' },
      { name: 'record', label: 'Record', icon: <AppTabIcon tab="record" />, onClick: fn() },
      { name: 'account', label: 'Account', icon: <AppTabIcon tab="account" />, onClick: fn() },
    ],
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Record' }));
    await expect(args.items[1]?.onClick).toHaveBeenCalledOnce();
  },
};

/** Where the map is not on show (map-hosts.ts) and in the Android app: Record and Account alone. */
export const WithoutMap: Story = {
  args: { items: appTabs('record').filter((item) => item.name !== 'map'), marked: 'record' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('Map')).toBeNull();
    await expect(canvas.getByRole('link', { name: 'Account' })).toBeVisible();
  },
};
