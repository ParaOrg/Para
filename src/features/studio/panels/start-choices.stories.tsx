import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { StartChoices } from './start-choices';

const meta = {
  title: 'Features/Studio/StartChoices',
  component: StartChoices,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-default p-4">
        <Story />
      </div>
    ),
  ],
  args: { onStartFrom: fn() },
} satisfies Meta<typeof StartChoices>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Under the points of a route with none yet (Figma 5448:7511). */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^A route from OSM/ }));
    await expect(args.onStartFrom).toHaveBeenLastCalledWith('osm');
    await userEvent.click(canvas.getByRole('button', { name: /^A route from old Para/ }));
    await expect(args.onStartFrom).toHaveBeenLastCalledWith('old-para');
  },
};
