import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { OsmEditedPicker } from './osm-edited-picker';

const meta = {
  title: 'Features/Studio/OsmEditedPicker',
  component: OsmEditedPicker,
  decorators: [
    (Story) => (
      <div className="w-fit rounded-xl border border-stroke-secondary bg-bg-surface shadow-large">
        <Story />
      </div>
    ),
  ],
  args: { value: { kind: 'preset', preset: '90d' }, today: '2026-11-30', onApply: fn() },
} satisfies Meta<typeof OsmEditedPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Last 90 days chosen: its range filled on the month (4999:3653). */
export const Preset: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Last 90 days' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Apply' }));
    await expect(args.onApply).toHaveBeenCalledWith({ kind: 'preset', preset: '90d' });
  },
};

/** Two days pressed make a custom range. */
export const CustomRange: Story = {
  args: { value: { kind: 'any' } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: '3 Nov 2026' }));
    await userEvent.click(canvas.getByRole('button', { name: '20 Nov 2026' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Apply' }));
    await expect(args.onApply).toHaveBeenCalledWith({
      kind: 'range',
      from: '2026-11-03',
      to: '2026-11-20',
    });
  },
};

/** Clear is Any time. */
export const Cleared: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Clear' }));
    await expect(args.onApply).toHaveBeenCalledWith({ kind: 'any' });
  },
};
