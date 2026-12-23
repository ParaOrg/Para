import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { StartFromAsk } from './start-from-ask';

/** Para's own question as Go here opens with location off (Figma frame 9a, 5391:3566). */
const meta = {
  title: 'Features/Routes/StartFromAsk',
  component: StartFromAsk,
  args: { onTurnOn: fn(), onPickStart: fn() },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 bg-bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StartFromAsk>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its two answers; Escape is "Pick a start instead". */
export const Asked: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Start from where you are?' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Turn on location' }));
    await expect(args.onTurnOn).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Pick a start instead' }));
    await userEvent.keyboard('{Escape}');
    await expect(args.onPickStart).toHaveBeenCalledTimes(2);
  },
};
