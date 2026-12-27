import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { AppTabBar } from './app-tab-bar';

const meta = {
  title: 'Shared/UI/AppTabBar',
  component: AppTabBar,
  // A phone's width, over a quiet ground as the map would be.
  decorators: [
    (Story) => (
      <div className="@container w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
  args: { marked: 'map' },
} satisfies Meta<typeof AppTabBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The bar itself: the pill inside the nav. */
const expectSize = async (nav: HTMLElement) => {
  await document.fonts.ready;
  const box = nav.firstElementChild?.getBoundingClientRect();
  await expect([box?.width, box?.height]).toEqual([224, 56]);
};

/** On the map, the other two tabs links to their pages. */
export const OnMap: Story = {
  play: async ({ canvas }) => {
    await expectSize(canvas.getByRole('navigation', { name: 'Screens' }));
    // The current tab goes nowhere, and says it is the one showing.
    await expect(canvas.queryByRole('link', { name: 'Map' })).toBeNull();
    await expect(canvas.getByText('Map')).toHaveAttribute('aria-current', 'page');
    await expect(canvas.getByRole('link', { name: 'Record' })).toHaveAttribute(
      'href',
      '/contribute/',
    );
    await expect(canvas.getByRole('link', { name: 'Account' })).toBeVisible();
  },
};

/** Record marked, and said to be the current one. */
export const OnRecord: Story = {
  args: { marked: 'record' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Record')).toHaveAttribute('aria-current', 'page');
    await expect(canvas.getByRole('link', { name: 'Map' })).not.toHaveAttribute('aria-current');
  },
};

/** Account marked. */
export const OnAccount: Story = { args: { marked: 'account' } };

/** All three on one page: a tab with an `onClick` is a button. */
export const WithButtons: Story = {
  args: {
    targets: {
      map: { onClick: fn() },
      record: { onClick: fn() },
      account: { onClick: fn() },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.queryByRole('link')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(args.targets?.record?.onClick).toHaveBeenCalledOnce();
  },
};

/** A ride recording, seen from the map: Record shows its time. The name says the minutes only. */
export const Recording: Story = {
  args: { ride: { state: 'recording', elapsedSeconds: 724 } },
  play: async ({ canvas }) => {
    await expectSize(canvas.getByRole('navigation', { name: 'Screens' }));
    await expect(
      canvas.getByRole('link', { name: 'Record, recording, 12 minutes' }),
    ).toHaveTextContent('12:04');
  },
};

/** The same, on Record itself. */
export const RecordingOnRecord: Story = {
  args: { marked: 'record', ride: { state: 'recording', elapsedSeconds: 724 } },
};

/** Paused: the pause mark in place of Record's, and the time in the words' dark. */
export const Paused: Story = {
  args: { ride: { state: 'paused', elapsedSeconds: 724 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Record, paused, 12 minutes' })).toBeVisible();
  },
};

/** Past an hour the time still fits its tab, so the bar keeps its size. */
export const LongRide: Story = {
  args: { ride: { state: 'recording', elapsedSeconds: 36_754 } },
  play: async ({ canvas }) => expectSize(canvas.getByRole('navigation', { name: 'Screens' })),
};

/** The phone's text at twice its size: the bar still fits, its tabs giving up their spare width. */
export const LargeText: Story = {
  args: { ride: { state: 'recording', elapsedSeconds: 36_754 } },
  beforeEach: () => {
    document.documentElement.style.fontSize = '200%';
    return () => document.documentElement.style.removeProperty('font-size');
  },
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const nav = canvas.getByRole('navigation', { name: 'Screens' });
    const bar = nav.firstElementChild;
    await expect(bar?.getBoundingClientRect().width).toBeLessThanOrEqual(nav.clientWidth);
    await expect(bar?.scrollWidth).toBeLessThanOrEqual(bar?.clientWidth ?? 0);
  },
};

/** Where the map is not on show: Record and Account alone. */
export const WithoutMap: Story = {
  args: { marked: 'record', tabs: ['record', 'account'] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Map')).toBeNull();
  },
};
