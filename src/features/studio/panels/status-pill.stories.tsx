import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { StatusPill } from './status-pill';

const meta = {
  title: 'Features/Studio/StatusPill',
  component: StatusPill,
  parameters: { layout: 'padded' },
  args: { status: 'draft' },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A draft is stored: the word says it, not only the colour. */
export const Draft: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Draft')).toBeVisible();
  },
};

/** Saved nowhere yet. */
export const NotSaved: Story = { args: { status: 'unsaved' } };

/** As commuters get it. */
export const Published: Story = { args: { status: 'published' } };

/** At the right of the sidebar's heading, as it stands there. */
export const BesideHeading: Story = {
  args: { status: 'unsaved' },
  decorators: [
    (Story) => (
      <div className="flex w-96 items-center justify-between gap-2 bg-surface p-4 font-sn-pro">
        <h2 className="text-xl/7 font-bold text-content-primary">Route Information</h2>
        <Story />
      </div>
    ),
  ],
};
