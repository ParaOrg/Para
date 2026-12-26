import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { DraftStoryFrame } from './draft-story-frame';
import { DRAFT_PLACES, hoursAgo, ROUTE_DRAFT } from './draft-story-rows';
import { HeldDraftPanel } from './held-draft-panel';
import type { DraftRow } from '../data/review-schema';

/** Another editor's draft of a new route, changed just now. */
const HELD: DraftRow = { ...ROUTE_DRAFT, editor_id: 'ana' };
/** The same, left 9 days without a change. */
const OLD: DraftRow = { ...HELD, created_at: hoursAgo(9 * 24), updated_at: hoursAgo(9 * 24) };

const meta = {
  title: 'Features/Studio/HeldDraftPanel',
  component: HeldDraftPanel,
  decorators: [
    (Story, { args }) => (
      <DraftStoryFrame drafts={[args.draft]}>
        <Story />
      </DraftStoryFrame>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { map: null, draft: HELD, places: DRAFT_PLACES, onSettled: fn(), onClose: fn() },
} satisfies Meta<typeof HeldDraftPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Who is changing it, what it says, all locked, and Approve; Discard… waits, and a line says until when. */
export const ByName: Story = {
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    await waitFor(() =>
      expect(
        panel.getByRole('dialog', { name: 'Aurora Boulevard to Tulay ng Kalayaan' }),
      ).toHaveFocus(),
    );
    await expect(panel.getByText(/Being changed by Ana Reyes/)).toBeVisible();
    await expect(panel.getByText('4 points · 2.7 km')).toBeVisible();
    await expect(panel.getByLabelText('Origin')).toBeDisabled();
    await expect(panel.getByLabelText('Vehicle')).toHaveValue('Jeepney');
    await expect(panel.getByRole('button', { name: 'Approve' })).toBeEnabled();
    await expect(panel.getByRole('button', { name: 'Discard…' })).toBeDisabled();
    await expect(
      panel.getByText(/^You can discard this from .* if it isn't changed\.$/),
    ).toBeVisible();
  },
};

/** Left 7 days without a change: Discard…, which asks first, beside Approve. */
export const OldDraft: Story = {
  args: { draft: OLD },
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    await expect(panel.getByRole('button', { name: 'Discard…' })).toBeEnabled();
    await expect(panel.getByText('Not changed for 9 days. You can discard it.')).toBeVisible();
    await expect(panel.queryByText(/You can discard this from/)).toBeNull();
  },
};

/** No name on file for the maker: plain words. */
export const NoNameOnFile: Story = {
  args: { draft: { ...HELD, editor_id: 'nobody-named' } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/Being changed by another editor/)).toBeVisible();
  },
};

/** The arrow, and Escape, close it. */
export const Closes: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Back' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledTimes(2);
  },
};
