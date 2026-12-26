import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { rowsOf, tabCounts } from './contribution-tabs';
import { STORY_CONTRIBUTIONS } from './contributor-story-data';
import { RecordingsListView } from './recordings-list-view';
import { useRecordingsFilters } from './use-recordings-filters';
import type { Contribution } from '../data/contributions-read';

interface ListStoryProps {
  contributions?: readonly Contribution[];
  isSignedIn?: boolean;
  isLoading?: boolean;
  hasFailed?: boolean;
  isCut?: boolean;
  returnToId?: string | null;
  isPhone?: boolean;
  onRetry?: () => void;
}

/** The list with its own filters over it, as the Contributors map holds them. */
function ListStory({
  contributions = STORY_CONTRIBUTIONS,
  isSignedIn = true,
  isLoading = false,
  hasFailed = false,
  isCut = false,
  returnToId = null,
  isPhone = false,
  onRetry = () => undefined,
}: ListStoryProps) {
  const filters = useRecordingsFilters();
  const isRead = isSignedIn && !isLoading && !hasFailed;
  return (
    <RecordingsListView
      filters={filters}
      counts={isRead ? tabCounts(contributions, filters.ride) : null}
      rows={rowsOf(contributions, filters.tab, filters.ride)}
      listedDays={filters.days}
      countRead={contributions.length}
      isSignedIn={isSignedIn}
      isLoading={isLoading}
      hasFailed={hasFailed}
      isCut={isCut}
      returnToId={returnToId}
      isPhone={isPhone}
      onRetry={onRetry}
      onSignIn={() => undefined}
      onOpenPlayground={() => undefined}
      onOpen={() => undefined}
      onPoint={() => undefined}
    />
  );
}

const meta = {
  title: 'Features/Studio/RecordingsListView',
  component: ListStory,
  decorators: [
    (Story) => (
      <div className="flex h-200 w-96 flex-col bg-para-surface-raised font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ListStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Chooses from a filter's menu, opened from its pill. */
async function choose(canvas: ReturnType<typeof within>, filter: RegExp, choice: string) {
  await userEvent.click(canvas.getByRole('button', { name: filter }));
  await userEvent.click(canvas.getByRole('menuitemradio', { name: choice }));
}

/** It opens on what no route or hintuan has been drawn from yet. */
export const Waiting: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Waiting 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByText('5 recordings, newest first')).toBeVisible();
  },
};

export const Used: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Used 2' }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
  },
};

export const All: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'All 7' }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(7);
  },
};

/** The counts are of the ride chosen, so they always match the rows. */
export const OneRide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await choose(canvas, /^Ride: /, 'Bus');
    await expect(canvas.getByRole('button', { name: 'Waiting 1' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'All 2' })).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1);
  },
};

/** None of the ride chosen: it says the filter hides the rest, and clears it. */
export const NoneOfRide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await choose(canvas, /^Ride: /, 'Ferry');
    await expect(canvas.getByText('No Ferry recordings waiting')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Show any ride' }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(5);
  },
};

/** On a phone, the filters open together in a sheet. */
export const FiltersSheet: Story = {
  args: { isPhone: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Ride: / }));
    const sheet = within(await canvas.findByRole('dialog', { name: 'Filters' }));
    await userEvent.click(sheet.getByRole('radio', { name: 'Bus' }));
    await userEvent.click(sheet.getByRole('button', { name: /^Show 1 / }));
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
    await expect(canvas.getByRole('button', { name: 'Ride: Bus' })).toBeVisible();
  },
};

export const NothingWaiting: Story = {
  args: { contributions: STORY_CONTRIBUTIONS.filter((c) => c.isUsed) },
};

/** Past the newest 500, nothing waiting is said of those alone. */
export const NothingWaitingOfTheNewest: Story = {
  args: { contributions: STORY_CONTRIBUTIONS.filter((c) => c.isUsed), isCut: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Nothing waiting in the newest 500')).toBeVisible();
  },
};

/** Nothing in the period: a longer one is offered. */
export const Empty: Story = {
  args: { contributions: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Show the last 90 days' }));
    await expect(canvas.getByText('No recordings in the last 90 days')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Show the last/ })).toBeNull();
    await choose(canvas, /^Received in: /, 'Last 30 days');
  },
};

export const Loading: Story = { args: { isLoading: true } };

export const Failed: Story = {
  args: { hasFailed: true, onRetry: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent('The recordings could not be read');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};

/** The period held more than the newest 500. */
export const CutAt500: Story = { args: { isCut: true } };

export const SignedOut: Story = { args: { isSignedIn: false } };

/** Back from a recording, its row has the focus. */
export const Returned: Story = {
  args: { returnToId: STORY_CONTRIBUTIONS[1].id },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByRole('button', { name: /^SM Fairview to Cubao/ });
    await waitFor(() => expect(row).toHaveFocus());
  },
};

/** Back from one that has gone, the focus is on the list's name. */
export const ReturnedToNone: Story = {
  args: { returnToId: 'gone' },
  play: async ({ canvasElement }) => {
    const heading = within(canvasElement).getByRole('heading', { name: 'Recordings' });
    await waitFor(() => expect(heading).toHaveFocus());
  },
};
