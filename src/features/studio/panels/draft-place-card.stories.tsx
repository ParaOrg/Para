import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { DraftPlaceCard } from './draft-place-card';
import { DraftStoryFrame } from './draft-story-frame';
import { HINTUAN_DRAFT } from './draft-story-rows';

const HINTUAN: HotspotRow = {
  id: 'new-place',
  name: 'Lagro Kanto',
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.06, 14.73] },
  area: null,
  note: null,
  createdAt: '2026-11-27T08:00:00Z',
};

const meta = {
  title: 'Features/Studio/DraftPlaceCard',
  component: DraftPlaceCard,
  decorators: [
    (Story, { args }) => (
      <DraftStoryFrame drafts={[args.draft]}>
        <Story />
      </DraftStoryFrame>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    map: null,
    draft: HINTUAN_DRAFT,
    hotspot: HINTUAN,
    onEdit: fn(),
    onApproved: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof DraftPlaceCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The editor's own draft of a hintuan: what it is, that it is a draft and when it was changed, and
 * Edit hintuan, which opens the editor. No Take down. Close and Escape close it.
 */
export const OwnHintuan: Story = {
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement);
    await waitFor(() => expect(card.getByRole('dialog', { name: 'Lagro Kanto' })).toHaveFocus());
    await expect(card.getByText('Draft')).toBeVisible();
    await expect(card.getByText('Draft, not published')).toBeVisible();
    await expect(card.getByText('2 hours ago, by you')).toBeVisible();
    await expect(card.queryByRole('button', { name: 'Take down' })).toBeNull();
    await userEvent.click(card.getByRole('button', { name: 'Edit hintuan' }));
    await expect(args.onEdit).toHaveBeenCalled();
    await userEvent.click(card.getByRole('button', { name: 'Close' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledTimes(2);
  },
};

/** A terminal: its Edit says so. */
export const OwnTerminal: Story = {
  args: { hotspot: { ...HINTUAN, name: 'Lagro Terminal', kind: 'terminal' } },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByRole('button', { name: 'Edit terminal' })).toBeVisible();
  },
};

/** Another editor's draft: who is changing it, and Approve; Edit cannot be pressed. */
export const AnotherEditors: Story = {
  args: { draft: { ...HINTUAN_DRAFT, editor_id: 'ana' } },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(await card.findByText(/Being changed by Ana Reyes/)).toBeVisible();
    await expect(card.getByRole('button', { name: 'Edit hintuan' })).toBeDisabled();
    await expect(card.getByRole('button', { name: 'Approve' })).toBeEnabled();
  },
};

/** A long name wraps beside the arrow. */
export const LongName: Story = {
  args: {
    hotspot: { ...HINTUAN, name: 'Bagong Silang Phase 5 Kanan Barangay Hall Loading Bay' },
  },
};
