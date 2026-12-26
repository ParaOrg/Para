import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { PublishedNow } from './published-now';
import type { PublicationState, PublicationSubject } from '../data/publication';

const waiting = (id: string, status: PublicationSubject['status']): PublicationSubject => ({
  id,
  kind: 'route',
  label: `Route ${id}`,
  status,
  revision: 2,
  updatedAt: '2026-11-26T04:00:00Z',
  statusAt: '2026-11-26T04:00:00Z',
});

const PUBLICATION: PublicationState = {
  publishedAt: '2026-11-25T16:46:00Z',
  published: { directions: [], hotspots: [] },
  subjects: [],
  waiting: [waiting('a', 'approved'), waiting('b', 'approved'), waiting('c', 'taken_down')],
};

const meta = {
  title: 'Features/Studio/PublishedNow',
  component: PublishedNow,
  args: {
    state: { status: 'ready', publication: PUBLICATION },
    isReloading: false,
    onReload: fn(),
    onOpenWaiting: fn(),
  },
  decorators: [
    (Story) => (
      <div className="flex w-96 flex-col gap-4 bg-para-surface-default p-5 font-sn-pro text-para-text-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PublishedNow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('2 reach the map, 1 leaves it')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: /Waiting for tonight’s publish/ }));
    await expect(args.onOpenWaiting).toHaveBeenCalled();
  },
};

export const NothingWaiting: Story = {
  args: { state: { status: 'ready', publication: { ...PUBLICATION, waiting: [] } } },
};

export const Reloading: Story = {
  args: { isReloading: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Reloading…' }));
    await expect(args.onReload).not.toHaveBeenCalled();
  },
};

export const Loading: Story = { args: { state: { status: 'loading' } } };

export const Failed: Story = { args: { state: { status: 'failed' } } };

/** The commuters' map is there; the database did not answer. */
export const WaitingUnknown: Story = { args: { state: { status: 'unknown' } } };
