import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { WhatsNewBody } from './whats-new-body';
import { WhatsNewPage } from './whats-new-page';
import type { ReleaseNotes } from './whats-new-schema';
import type { WhatsNewState } from './whats-new-store';

const RELEASES: ReleaseNotes[] = [
  {
    release: '2026-12-11',
    date: '2026-12-11',
    time: '14:08',
    fixes: ['Tapping a route opens its card faster.'],
  },
  {
    release: '2026-12-10',
    date: '2026-12-10',
    time: '09:30',
    changes: ['Para asks to be installed only when you’re not busy with the map.'],
  },
  {
    release: '2026-12-03',
    date: '2026-12-03',
    time: '16:45',
    fixes: ['Trip fares between Novaliches and Tala now add up right.'],
  },
  {
    release: '2026-12-01',
    date: '2026-12-01',
    time: '00:15',
    updates: [
      'Big places like malls, parks and NAIA show their names when you zoom out.',
      'The route card glides more smoothly when you flick it.',
    ],
    changes: ['Start and End now sit on the jeepney stop itself.', 'Map colours are brighter.'],
  },
];

const LONG_RELEASES: ReleaseNotes[] = Array.from({ length: 12 }, (_, i) => ({
  release: `2026-11-${String(28 - i * 2).padStart(2, '0')}`,
  date: `2026-11-${String(28 - i * 2).padStart(2, '0')}`,
  time: '12:00',
  fixes: [
    'A change described at length, so that it wraps over two or three lines on a phone and the page has to scroll to show every version of Para that came before this one.',
  ],
  updates: ['A shorter update.', 'And another, to fill the group.'],
}));

const meta = {
  title: 'Features/PublishedMap/WhatsNewPage',
  component: WhatsNewPage,
  // A phone, the page over its map: absolute, so the box is what it covers.
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-clip bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { onBack: fn(), opener: null, children: null },
} satisfies Meta<typeof WhatsNewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page with the notes in the state given, the newest the build's own. */
const withNotes = (state: WhatsNewState) => (
  <WhatsNewBody state={state} yourRelease="2026-12-11" onTryAgain={fn()} />
);

/** Every version, newest first, the running one marked "Your version" (Figma 5097:3287). */
export const SeveralVersions: Story = {
  args: { children: withNotes({ status: 'ready', releases: RELEASES }) },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // The page focuses its title in an effect: a production build's play can start before it runs.
    const title = canvas.getByRole('heading', { level: 1, name: 'What’s new' });
    await waitFor(() => expect(title).toHaveFocus());
    const versions = canvas.getAllByRole('heading', { level: 2 });
    await expect(versions.map((heading) => heading.textContent)).toEqual([
      '11 Dec 2026, 2:08 PM, Your version',
      '10 Dec 2026, 9:30 AM',
      '3 Dec 2026, 4:45 PM',
      '1 Dec 2026, 12:15 AM',
    ]);
    await userEvent.click(canvas.getByRole('button', { name: 'Back' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

/** A version waiting above the commuter's own: the newest unmarked, theirs marked under it. */
export const NewerWaiting: Story = {
  args: {
    children: (
      <WhatsNewBody
        state={{ status: 'ready', releases: RELEASES }}
        yourRelease="2026-12-10"
        onTryAgain={fn()}
      />
    ),
  },
};

/** Two releases on one day: each its own version, read apart by its time, the commuter's by its release. */
export const TwoReleasesOneDay: Story = {
  args: {
    children: (
      <WhatsNewBody
        state={{
          status: 'ready',
          releases: [
            {
              release: '2026-12-15b',
              date: '2026-12-15',
              time: '10:56',
              fixes: ['Pinch to zoom on a laptop.'],
            },
            {
              release: '2026-12-15',
              date: '2026-12-15',
              time: '01:21',
              updates: ['A card says Para updated.'],
            },
          ],
        }}
        yourRelease="2026-12-15"
        onTryAgain={fn()}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const versions = within(canvasElement).getAllByRole('heading', { level: 2 });
    await expect(versions.map((heading) => heading.textContent)).toEqual([
      '15 Dec 2026, 10:56 AM',
      '15 Dec 2026, 1:21 AM, Your version',
    ]);
  },
};

/** Escape goes back, as Back does: from the title, and with the focus dropped to the body. */
export const EscapeGoesBack: Story = {
  args: { children: withNotes({ status: 'ready', releases: RELEASES }) },
  play: async ({ args, canvasElement }) => {
    // Escape is listened for in an effect, run with the one that focuses the title: once the title
    // has the focus, the listener is there.
    const title = within(canvasElement).getByRole('heading', { level: 1 });
    await waitFor(() => expect(title).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await expect(args.onBack).toHaveBeenCalledTimes(1);
    title.blur();
    await expect(document.body).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect(args.onBack).toHaveBeenCalledTimes(2);
  },
};

/** The notes on their way: the page says so. */
export const Loading: Story = {
  args: { children: withNotes({ status: 'loading' }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Loading');
  },
};

const handleTryAgain = fn();

/** The notes could not be read: it says so, and offers to try again. */
export const Failed: Story = {
  args: {
    children: (
      <WhatsNewBody
        state={{ status: 'failed' }}
        yourRelease="2026-12-11"
        onTryAgain={handleTryAgain}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('couldn’t be loaded');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(handleTryAgain).toHaveBeenCalledOnce();
  },
};

/** A file with nothing in it yet: there is nothing to list, and it says so. */
export const Empty: Story = {
  args: { children: withNotes({ status: 'ready', releases: [] }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    await expect(canvas.getByText(/Nothing here yet/)).toBeVisible();
  },
};

/** Many versions and long changes: the page scrolls, the title bar staying at its top. */
export const LongContent: Story = {
  args: { children: withNotes({ status: 'ready', releases: LONG_RELEASES }) },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement).getByTestId('whats-new');
    await expect(page.scrollHeight).toBeGreaterThan(page.clientHeight);
  },
};

/** The narrowest phone, 320 wide: the changes wrap, nothing runs off the side. */
export const NarrowPhone: Story = {
  args: { children: withNotes({ status: 'ready', releases: RELEASES }) },
  decorators: [
    (Story) => (
      <div className="relative h-[568px] w-80 overflow-clip">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const page = within(canvasElement).getByTestId('whats-new');
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
