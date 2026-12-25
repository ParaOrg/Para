import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MapCard } from './map-card';
import { ON_THE_MAP_AT_FIRST } from './on-the-map';

const meta = {
  title: 'Features/Studio/MapCard',
  component: MapCard,
  args: {
    shown: ON_THE_MAP_AT_FIRST,
    onChange: fn(),
    isReading: false,
    hasFailed: false,
    onRetry: fn(),
    isFolding: false,
  },
  decorators: [
    (Story) => (
      <div className="relative h-80 w-96 bg-bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MapCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Recordings', pressed: true })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Hintos', pressed: false }));
    await expect(args.onChange).toHaveBeenCalledWith('hintos', true);
  },
};

export const EverythingShown: Story = {
  args: { shown: { recordings: true, hintos: true, flags: true, routes: true } },
};

export const Reading: Story = {
  args: { shown: { ...ON_THE_MAP_AT_FIRST, hintos: true }, isReading: true },
};

export const Failed: Story = {
  args: { shown: { ...ON_THE_MAP_AT_FIRST, flags: true }, hasFailed: true },
};

/** On a phone, its name alone until it is pressed. */
export const Folding: Story = {
  args: { isFolding: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('list')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'On the map' }));
    await expect(canvas.getByRole('list')).toBeVisible();
  },
};
