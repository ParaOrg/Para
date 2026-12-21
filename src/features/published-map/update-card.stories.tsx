import type { Meta, StoryObj } from '@storybook/react-vite';
import type { MouseEvent } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { UpdateCard } from './update-card';
import type { ReleaseNotes } from './whats-new-schema';

const DEFAULT_NOTES: ReleaseNotes = {
  release: '2026-12-11',
  date: '2026-12-11',
  time: '14:08',
  fixes: ['Trip fares between Novaliches and Tala now add up right.'],
  updates: [
    'Big places like malls, parks and NAIA show their names when you zoom out.',
    'The route card glides more smoothly when you flick it.',
  ],
  changes: ['Start and End now sit on the hintuan itself.'],
};

const LONG_NOTES: ReleaseNotes = {
  release: '2026-12-11',
  date: '2026-12-11',
  time: '14:08',
  fixes: [
    'Trip fares between Novaliches and Tala now add up right.',
    'Your chosen route no longer jumps when the map loads.',
    'The map opens faster when you come back.',
  ],
  updates: [
    'Big places like malls, parks and NAIA show their names when you zoom out.',
    'The route card glides more smoothly when you flick it.',
    'Tap a route line to bring its card to the middle.',
    'Malls are named as soon as you see the streets.',
  ],
  changes: [
    'Start and End now sit on the hintuan itself.',
    'Small streets fade when you zoom out, so routes stand out.',
    'Map colours are brighter.',
    'Para asks to be installed only after the map is drawn.',
  ],
};

const SHORT_NOTES: ReleaseNotes = {
  release: '2026-12-11',
  date: '2026-12-11',
  time: '14:08',
  fixes: ['Tapping a route opens its card faster.'],
};

const meta = {
  title: 'Features/PublishedMap/UpdateCard',
  component: UpdateCard,
  // Over the map, 16 in from a phone's sides, as Notices places it.
  decorators: [
    (Story) => (
      <div className="h-[700px] w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    notes: DEFAULT_NOTES,
    onUpdate: fn(),
    onLater: fn(),
    allChangesHref: '/?whats-new',
    // As the page's own handler does on a plain tap, so the story's frame never follows the link.
    onSeeAllChanges: fn((event: MouseEvent<HTMLAnchorElement>) => event.preventDefault()),
  },
} satisfies Meta<typeof UpdateCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const open = async (canvasElement: HTMLElement) => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'See what’s new' }));
};

/** Folded, as it first comes: the map stays in reach, and Update is one tap. */
export const Folded: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'See what’s new' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Update' }));
    await expect(args.onUpdate).toHaveBeenCalledOnce();
  },
};

/** Opened: the release's groups, then Later and Update Para. */
export const Opened: Story = {
  play: async ({ args, canvasElement }) => {
    await open(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Fixes' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Later' }));
    await expect(args.onLater).toHaveBeenCalledOnce();
  },
};

/**
 * See all changes, under the notes: a link to the changelog page's address, so it opens in a new
 * tab too; a tap is handed to the page's own code, which opens the page in place.
 */
export const SeeAllChanges: Story = {
  play: async ({ args, canvasElement }) => {
    await open(canvasElement);
    const link = within(canvasElement).getByRole('link', { name: 'See all changes' });
    await expect(link).toHaveAttribute('href', '/?whats-new');
    await userEvent.click(link);
    await expect(args.onSeeAllChanges).toHaveBeenCalledOnce();
  },
};

/** A long release scrolls inside the card; the buttons stay in sight. */
export const OpenedLong: Story = {
  args: { notes: LONG_NOTES },
  play: async ({ canvasElement }) => {
    await open(canvasElement);
    const region = within(canvasElement).getByRole('region', { name: 'What’s new' });
    await expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
  },
};

/** One short change, in its one group: the empty groups are left out. */
export const OpenedShort: Story = {
  args: { notes: SHORT_NOTES },
  play: async ({ canvasElement }) => {
    await open(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('heading', { name: 'Updates' })).toBeNull();
    await expect(canvas.queryByRole('heading', { name: 'Changes' })).toBeNull();
  },
};

/** Escape folds it and gives the focus back to the toggle. */
export const EscapeFolds: Story = {
  play: async ({ canvasElement }) => {
    await open(canvasElement);
    await userEvent.keyboard('{Escape}');
    const toggle = within(canvasElement).getByRole('button', { name: 'See what’s new' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveFocus();
  },
};

/** The notes still loading, failed or absent: Later and Update only. */
export const WithoutNotes: Story = {
  args: { notes: null },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'See what’s new' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Later' }));
    await expect(args.onLater).toHaveBeenCalledOnce();
  },
};

/** On the narrowest phone, 320, the card 288 wide: the folded row must still be 76 tall. */
export const NarrowPhone: Story = {
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};
