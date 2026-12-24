import type { Meta, StoryObj } from '@storybook/react-vite';

import { STILL_LOADING } from './still-loading';

/**
 * What a card says while its fetched part cannot come: a trip's timeline, or Go here's ways. The
 * card's own head is up over it, and the part is asked for again.
 */
const meta = {
  title: 'Features/Routes/StillLoading',
  render: () => <div className="@container w-98.25 bg-bg-surface">{STILL_LOADING}</div>,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** At a phone's width. */
export const Default: Story = {};
