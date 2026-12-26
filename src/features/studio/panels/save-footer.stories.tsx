import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { SaveFooter } from './save-footer';

const meta = {
  title: 'Features/Studio/SaveFooter',
  component: SaveFooter,
  decorators: [
    (Story) => (
      <div className="flex w-96 flex-col bg-para-surface-raised font-sn-pro">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: { busyIntent: null, onPublish: fn() },
} satisfies Meta<typeof SaveFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new route: Save as draft and Publish, half each. */
export const Draft: Story = {
  play: async ({ canvasElement }) => {
    const names = within(canvasElement)
      .getAllByRole('button')
      .map((b) => b.textContent);
    await expect(names).toEqual(['Save as draft', 'Publish']);
  },
};

/** Publishing: its button says so, and nothing can be pressed twice. */
export const Publishing: Story = {
  args: { busyIntent: 'publish' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Publishing…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
  },
};

/** Saving a draft: Save as draft says so. */
export const Saving: Story = {
  args: { busyIntent: 'draft' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Saving…' })).toBeDisabled();
  },
};

/** The line can't be saved yet: both saves wait, and the reason stands over them. */
export const Blocked: Story = {
  args: { saveBlocked: 'Add at least 2 points' },
  play: async ({ canvasElement }) => {
    const save = within(canvasElement).getByRole('button', { name: 'Save as draft' });
    await expect(save).toBeDisabled();
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'Add at least 2 points',
    );
  },
};

/** A field stands in the way: which one, said for as long as it does. */
export const Refused: Story = {
  args: {
    refusal: { text: 'The two ends have to be different places.', fields: ['destination'] },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Fix the destination to save this route.',
    );
    await expect(canvas.getByRole('button', { name: 'Publish' })).toBeDisabled();
  },
};

/** A stored draft as it is, which the form would now refuse: only the database judges its Approve. */
export const RefusedStored: Story = {
  args: { ...Refused.args, hasDraft: true, isPublishStored: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Approve' })).toBeEnabled();
  },
};

/** An ikot whose line is still open: the way back to close it. */
export const OpenIkot: Story = {
  args: {
    refusal: {
      text: 'An ikot ends where it began. This line ends 210 m from its start: go back to the map and click the start point with Snap or Draw on.',
      fields: [],
    },
    onFixLine: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Go back and close it' }),
    );
    await expect(args.onFixLine).toHaveBeenCalledOnce();
  },
};

/** Published and unchanged: Unpublish, no saves. */
export const Published: Story = {
  args: { status: 'published', onUnpublish: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const names = canvas.getAllByRole('button').map((b) => b.textContent);
    await expect(names).toEqual(['Unpublish']);
    await userEvent.click(canvas.getByRole('button', { name: 'Unpublish' }));
    await expect(args.onUnpublish).toHaveBeenCalled();
  },
};

/** Unpublishing: its button says so, and nothing can be pressed twice. */
export const Unpublishing: Story = {
  args: { status: 'published', isUnpublishing: true, onUnpublish: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Unpublishing…' })).toBeDisabled();
  },
};

/** A draft is stored (own or another editor's): Publish reads Approve. */
export const WithDraft: Story = {
  args: { hasDraft: true },
  play: async ({ canvasElement }) => {
    const names = within(canvasElement)
      .getAllByRole('button')
      .map((b) => b.textContent);
    await expect(names).toEqual(['Save as draft', 'Approve']);
  },
};

/** The editor's own draft: Discard beside the saves, asking nothing here (the panel asks). */
export const OwnDraft: Story = {
  args: { hasDraft: true, onDiscard: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const names = canvas.getAllByRole('button').map((b) => b.textContent);
    await expect(names).toEqual(['Discard', 'Save as draft', 'Approve']);
    await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expect(args.onDiscard).toHaveBeenCalled();
  },
};

/** Approving the stored draft: Approve says so, and nothing can be pressed twice. */
export const Approving: Story = {
  args: { hasDraft: true, onDiscard: fn(), draftBusy: 'publish' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Approving…' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Discard' })).toBeDisabled();
  },
};

/** Discarding: Discard says so. */
export const Discarding: Story = {
  args: { hasDraft: true, onDiscard: fn(), draftBusy: 'discard' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Discarding…' })).toBeDisabled();
  },
};

/** The editor's own draft at the narrowest panel, a tablet's: the three still stand side by side or wrap. */
export const OwnDraftNarrow: Story = {
  args: { hasDraft: true, onDiscard: fn() },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};
