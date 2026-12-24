import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, userEvent, within } from 'storybook/test';

import { createQueryClient } from '@/shared/lib/query-client';

import { SavedCard } from './saved-card';
import { waitForHeadingFocus } from '../common/heading-focus-play';
import type { Recording } from '../storage/recording-schema';
import { FAILED } from '../uploads/upload-failures';

const T0 = Date.UTC(2026, 0, 25, 1, 0);
const RECORDING: Recording = {
  version: 2,
  id: '11111111-0000-4000-8000-000000000001',
  status: 'saved',
  startedAt: T0,
  stoppedAt: T0 + 72 * 60_000,
  savedAt: T0 + 73 * 60_000,
  gaps: [],
  modes: [{ time: T0, to: 'ride' }],
  startPointName: 'Cubao',
  endPointName: 'SM Fairview',
  description: '',
  rideKind: 'Jeep',
  distanceM: 16_400,
};

const meta = {
  title: 'Features/Contribute/SavedCard',
  component: SavedCard,
  args: {
    recording: RECORDING,
    status: { state: 'uploading' },
    trail: null,
    onOpen: fn(),
    onRetry: fn(),
    onClose: fn(),
    onOpenCredits: fn(),
  },
  decorators: [
    (Story) => (
      <QueryClientProvider client={createQueryClient()}>
        <div className="relative h-150 w-98.25 bg-surface-quaternary">
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof SavedCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Just saved and on its way (3d, 5449:8398). */
export const Saved: Story = {
  play: async ({ canvasElement, args }) => {
    await waitForHeadingFocus(canvasElement);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'See it' }));
    await expect(args.onOpen).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
};

/** Arrived while the card shows: its line turns green. */
export const Uploaded: Story = { args: { status: { state: 'uploaded', at: T0, by: 'phone' } } };

/** No connection: it goes by itself later. */
export const WaitingForSignal: Story = {
  args: { status: { state: 'failed', ...FAILED.offline } },
};

/** Not sent by itself: no consent to the terms yet, or uploads off here. */
export const KeptOnThisPhone: Story = { args: { status: { state: 'held' } } };

/** Only the contributor can send it (3e, 5449:8686). */
export const NotUploadedYet: Story = {
  args: { status: { state: 'failed', ...FAILED['check-failed'] } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Not uploaded yet' })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole('button', { name: 'Later' }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
};

/** Refused by Para's checks, which would refuse the same recording again: no Try again. */
export const Refused: Story = {
  args: { status: { state: 'failed', ...FAILED.refused } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Not uploaded' })).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull();
  },
};

/** One that can never go: no Try again to offer. */
export const TooLarge: Story = {
  args: { status: { state: 'failed', ...FAILED['line-too-large'] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  },
};
