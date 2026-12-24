import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { HistoryScreen } from './history-screen';
import type { HistoryItems, HistoryLoad } from './use-history-items';
import { othersWaitingWords, WAITS_FOR_AGREEMENT } from '../consent/consent-words';
import type { Recording } from '../storage/recording-schema';
import { BottomToolbar } from '../toolbar/bottom-toolbar';
import { TOOLBAR_PLACE } from '../toolbar/toolbar-place';
import type { UploadStatus } from '../uploads/upload-state';
import type { Uploads } from '../uploads/use-uploads';

const T0 = Date.UTC(2026, 9, 19, 0, 0, 0);
const PLACES = ['SM Fairview', 'Lagro', 'Novaliches', 'Tala', 'Quezon Memorial Circle'];
const ride = (index: number, startPointName: string): Recording => ({
  version: 2,
  id: `11111111-0000-4000-8000-${String(index).padStart(12, '0')}`,
  status: 'saved',
  startedAt: T0 + index * 3_600_000,
  stoppedAt: T0 + index * 3_600_000 + (index + 1) * 600_000,
  savedAt: T0 + index * 3_600_000 + (index + 1) * 600_000 + 30_000,
  gaps: [],
  modes: [],
  startPointName,
  endPointName: 'Cubao',
  description: '',
  rideKind: 'Jeep',
});
const rides = PLACES.map((place, index) => ride(index, place));

const UPLOADED: UploadStatus = { state: 'uploaded', at: T0, by: 'this-phone' };
const WAITING: UploadStatus = { state: 'waiting' };
const UPLOADING: UploadStatus = { state: 'uploading' };
const OFFLINE: UploadStatus = {
  state: 'failed',
  message: 'Not uploaded yet: no signal. It tries again when the phone is back online.',
  brief: 'No signal',
  willRetry: true,
};
const NOT_ACCEPTING: UploadStatus = {
  state: 'failed',
  message:
    'Not uploaded yet: Para cannot take uploads right now. It stays on this phone. It tries again later.',
  brief: "Para isn't taking uploads now",
  willRetry: true,
};
const REFUSED: UploadStatus = {
  state: 'failed',
  message: "Para's checks refused this recording. It stays on this phone.",
  brief: "Refused by Para's checks",
  willRetry: false,
};

/** Uploads that answer each recording from `statuses` (by id), or `fallback` for any not listed. */
const uploadsOf = (statuses: Record<string, UploadStatus>, fallback: UploadStatus): Uploads => {
  const statusOf = (recording: Recording): UploadStatus => statuses[recording.id] ?? fallback;
  return {
    statusOf,
    waitingCount: 0,
    upload: fn(),
    check: null,
  };
};
const allOf = (status: UploadStatus): Uploads => uploadsOf({}, status);

const READY: HistoryLoad = { state: 'ready', message: null, onRetry: fn() };

/** What History lists: `recordings`, each answered by `uploads`; those in `elsewhere` are not on this phone. */
const itemsOf = (
  recordings: readonly Recording[],
  uploads: Uploads,
  { load = READY, elsewhere = [] }: { load?: HistoryLoad; elsewhere?: readonly Recording[] } = {},
): HistoryItems => ({
  recordings,
  uploads,
  isOnPhone: (recording) => !elsewhere.some((other) => other.id === recording.id),
  factsOf: () => ({ distanceM: 12_400, isWalkOnly: false, trail: null }),
  usedOf: () => [],
  load,
});

const meta = {
  title: 'Features/Contribute/HistoryScreen',
  component: HistoryScreen,
  parameters: { layout: 'fullscreen' },
  args: {
    items: itemsOf(rides, allOf(UPLOADED)),
    pictures: new Map(),
    onOpenRecord: fn(),
    onOpenRide: fn(),
  },
  decorators: [
    (Story) => (
      <div className="relative h-211 w-97.5 overflow-hidden">
        <Story />
        {/* The page's toolbar over its foot, as contribute-page.tsx stands it. */}
        <div className={TOOLBAR_PLACE}>
          <BottomToolbar current="history" onOpenRecord={fn()} onOpenAccount={fn()} />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof HistoryScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One list, newest first, whatever each upload's state: sending, waiting, uploaded, on the phone alone. */
export const Mixed: Story = {
  args: {
    items: itemsOf(
      rides,
      uploadsOf(
        {
          [rides[0].id]: UPLOADING,
          [rides[1].id]: OFFLINE,
          [rides[2].id]: UPLOADED,
          [rides[3].id]: UPLOADED,
          [rides[4].id]: { state: 'removed' },
        },
        UPLOADED,
      ),
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole('heading', { level: 1, name: 'History' })).toHaveFocus(),
    );
    await expect(canvas.getAllByRole('heading', { level: 2 })).toHaveLength(5);
    await expect(canvas.getByRole('navigation', { name: 'Screens' })).toBeInTheDocument();
    // History is inside Account: Account stays marked over it.
    await expect(
      canvas.getByText('Account', { selector: '[aria-current="page"]' }),
    ).toBeInTheDocument();
  },
};

export const Uploading: Story = { args: { items: itemsOf(rides, allOf(UPLOADING)) } };

/** Waiting for the signal to come back. */
export const Offline: Story = {
  args: {
    items: itemsOf(rides, uploadsOf({ [rides[0].id]: WAITING, [rides[1].id]: OFFLINE }, OFFLINE)),
  },
};

/** Para is not taking uploads right now: it will retry on its own. */
export const NotAccepting: Story = { args: { items: itemsOf(rides, allOf(NOT_ACCEPTING)) } };

/** Para's checks refused it: Tap retry upload on every card. */
export const Refused: Story = { args: { items: itemsOf(rides, allOf(REFUSED)) } };

/** Agreed, but Para does not have the answer yet; and rides of other accounts, by number alone. */
export const WaitingForAgreement: Story = {
  args: {
    items: itemsOf(rides, allOf({ state: 'waiting', isAgreementPending: true })),
    othersWaitingCount: 2,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText(WAITS_FOR_AGREEMENT.card)).toHaveLength(rides.length);
    await expect(canvas.getByText(othersWaitingWords(2))).toBeInTheDocument();
  },
};

/** Nothing of this account's, on a phone that holds another's. */
export const EmptyWithAnothersRide: Story = {
  args: { items: itemsOf([], allOf(UPLOADED)), othersWaitingCount: 1 },
};

export const Uploaded: Story = { args: { items: itemsOf(rides, allOf(UPLOADED)) } };

/** Nothing saved on this phone yet: one line and the way to Record. */
export const Empty: Story = {
  args: { items: itemsOf([], allOf(UPLOADED)) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No recordings yet.')).toBeInTheDocument();
    await expect(canvas.queryByRole('list')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Record a route' })).toBeInTheDocument();
  },
};

/** Thirty recordings: the list scrolls under the title, which takes its shadow, and fades under the toolbar. */
export const LongList: Story = {
  args: {
    items: itemsOf(
      Array.from({ length: 30 }, (_, index) => ride(index, PLACES[index % PLACES.length])),
      allOf(UPLOADED),
    ),
  },
};

/** The list scrolled: the title takes its BottomShadow (4518:25024). */
export const Scrolled: Story = {
  args: LongList.args,
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector('ul')?.parentElement;
    list?.scrollTo({ top: 400 });
    list?.dispatchEvent(new Event('scroll'));
    await waitFor(() =>
      expect(canvasElement.querySelector('header')).toHaveClass('shadow-bottom-shadow'),
    );
  },
};

const OTHER_PHONE = [ride(10, 'Fairview Center Mall'), ride(11, 'Philcoa')];

/** Uploads the account made on another phone sit among the rest, and open their ride the same way. */
export const FromAnotherPhone: Story = {
  args: {
    items: itemsOf([...rides.slice(0, 2), ...OTHER_PHONE], allOf(UPLOADED), {
      elsewhere: OTHER_PHONE,
    }),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(4);
    await userEvent.click(canvas.getByRole('button', { name: 'Fairview Center Mall' }));
    await expect(args.onOpenRide).toHaveBeenCalledTimes(1);
  },
};

const LOADING: HistoryLoad = { state: 'loading', message: null, onRetry: fn() };
const FAILED: HistoryLoad = {
  state: 'error',
  message: "No signal — can't load your uploads",
  onRetry: fn(),
};

/** The account's uploads are still coming; this phone's own are already there. */
export const LoadingAlongside: Story = {
  args: { items: itemsOf(rides, allOf(UPLOADED), { load: LOADING }) },
};

/**
 * Nothing on this phone and the account's uploads not here yet: after the first moments, cards'
 * shapes shimmer where the list comes.
 */
export const Loading: Story = {
  args: { items: itemsOf([], allOf(UPLOADED), { load: LOADING }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Loading your rides');
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-skeleton]:not(.invisible)')).not.toBeNull(),
    );
  },
};

/** The account's uploads could not be loaded: the phone's own stay, with the reason and Try again. */
export const LoadFailedAlongside: Story = {
  args: { items: itemsOf(rides, allOf(UPLOADED), { load: FAILED }) },
};

export const LoadFailed: Story = {
  args: { items: itemsOf([], allOf(UPLOADED), { load: FAILED }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('alert')).toHaveTextContent("can't load your uploads");
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  },
};
