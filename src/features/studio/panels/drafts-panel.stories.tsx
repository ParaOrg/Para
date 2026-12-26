import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { DraftStoryFrame } from './draft-story-frame';
import { DRAFT_PLACES, HINTUAN_DRAFT, hoursAgo, ROUTE_DRAFT } from './draft-story-rows';
import { DraftsPanel } from './drafts-panel';

const meta = {
  title: 'Features/Studio/DraftsPanel',
  component: DraftsPanel,
  decorators: [
    (Story) => (
      <DraftStoryFrame>
        <Story />
      </DraftStoryFrame>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    drafts: [
      ROUTE_DRAFT,
      { ...ROUTE_DRAFT, id: 'anas', editor_id: 'ana', updated_at: hoursAgo(0) },
      { ...HINTUAN_DRAFT, id: 'bens', editor_id: 'ben', updated_at: hoursAgo(9 * 24) },
    ],
    hasFailed: false,
    onRetry: fn(),
    places: DRAFT_PLACES,
    onOpen: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof DraftsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The editor's own, then the others', each saying whose it is and when it was changed. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const panel = within(canvasElement);
    const yours = within(panel.getByRole('list', { name: 'Yours' }));
    await expect(yours.getAllByRole('button')).toHaveLength(1);
    await expect(yours.getByText('Changed 2 hours ago')).toBeVisible();
    const others = within(panel.getByRole('list', { name: 'Other editors' }));
    await expect(others.getByText('Ana Reyes · changed just now')).toBeVisible();
    await userEvent.click(others.getByRole('button', { name: /Sinai Street/ }));
    await expect(args.onOpen).toHaveBeenCalledWith('bens');
  },
};

/** Only the editor's own: no second group. */
export const OnlyYours: Story = {
  args: { drafts: [ROUTE_DRAFT] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Other editors')).toBeNull();
  },
};

/** A long name stands whole, on as many lines as it needs. */
export const LongName: Story = {
  args: {
    drafts: [
      {
        ...HINTUAN_DRAFT,
        payload: { stop: { name: 'Bagong Silang Phase 5 Kanan Barangay Hall Loading Bay' } },
      },
    ],
  },
};

export const Loading: Story = { args: { drafts: undefined } };

export const Empty: Story = { args: { drafts: [] } };

/** The drafts could not be read: Try again reads them. */
export const Failed: Story = {
  args: { drafts: undefined, hasFailed: true },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};
