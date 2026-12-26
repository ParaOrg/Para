import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { BusyButton } from './busy-button';

const meta = {
  title: 'Features/Studio/BusyButton',
  component: BusyButton,
  args: { variant: 'primary', label: 'Saving…', isBusy: true, disabled: true },
} satisfies Meta<typeof BusyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At work: it keeps its colours, turns a spinner and says at what. */
export const Busy: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  },
};

export const BusySecondary: Story = { args: { variant: 'secondary', label: 'Publishing…' } };

/** Off, and not at work: grey. */
export const Off: Story = { args: { label: 'Save as draft', isBusy: false } };
