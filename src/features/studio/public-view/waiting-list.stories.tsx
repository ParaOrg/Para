import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { WaitingList } from './waiting-list';
import { WaitingNote } from './waiting-note';
import type { PublicationSubject } from '../data/publication';

const meta = {
  title: 'Features/Studio/WaitingList',
  component: WaitingList,
  args: { chosen: null, onChoose: fn(), state: { status: 'loading' } },
  decorators: [
    (Story) => (
      <div className="flex w-96 flex-col gap-4 bg-para-surface-default p-5 font-sn-pro text-para-text-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WaitingList>;
export default meta;
type Story = StoryObj<typeof meta>;

const PUBLISHED_AT = '2026-10-18T09:00:00Z';
const subject = (
  id: string,
  kind: PublicationSubject['kind'],
  label: string,
  status: PublicationSubject['status'],
): PublicationSubject => ({
  id,
  kind,
  label,
  status,
  revision: 3,
  updatedAt: '2026-10-18T10:00:00Z',
  statusAt: '2026-10-18T10:00:00Z',
});

export const Default: Story = {
  args: {
    state: {
      status: 'ready',
      publishedAt: PUBLISHED_AT,
      subjects: [
        subject('a', 'hotspot', 'Palma Hall', 'approved'),
        subject('b', 'route', 'Fairview – Capitol', 'taken_down'),
      ],
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('list', { name: 'Reaches the map · 1' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: /Fairview – Capitol/ }));
    await expect(args.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  },
};

/** One that leaves the map, shown on the studio's map beside the list. */
export const Chosen: Story = {
  args: {
    ...Default.args,
    chosen: 'route:b',
    chosenNote: <WaitingNote status="taken_down" isShown onShowCommuters={fn()} />,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: /Fairview – Capitol/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByText(/Commuters see it until tonight/)).toBeVisible();
  },
};
export const Loading: Story = {};
export const Empty: Story = {
  args: { state: { status: 'ready', publishedAt: PUBLISHED_AT, subjects: [] } },
};
export const ErrorState: Story = {
  args: {
    state: { status: 'error', onRetry: () => undefined },
  },
};
export const LongContent: Story = {
  args: {
    state: {
      status: 'ready',
      publishedAt: PUBLISHED_AT,
      subjects: Array.from({ length: 12 }, (_, i) =>
        subject(
          `r${i}`,
          'route',
          `Fairview Terminal – Quezon Memorial Circle via Commonwealth Avenue and Tandang Sora ${i + 1}`,
          i % 3 === 0 ? 'taken_down' : 'approved',
        ),
      ),
    },
  },
};
