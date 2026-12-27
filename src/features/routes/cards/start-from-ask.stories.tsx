import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { StartFromAsk } from './start-from-ask';

/** Para's own question as Go here opens with location off (Figma frame 9a, 5391:3566). */
const meta = {
  title: 'Features/Routes/StartFromAsk',
  component: StartFromAsk,
  args: { isFinding: false, onTurnOn: fn(), onPickStart: fn() },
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

/** Its two answers. */
export const Asked: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Start from where you are?' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Turn on location' }));
    await expect(args.onTurnOn).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Pick a start instead' }));
    await expect(args.onPickStart).toHaveBeenCalledOnce();
  },
};

/**
 * "Turn on location" pressed: it says they are being found and keeps the focus, a second press does
 * nothing, and a start can still be picked.
 */
export const FindingYou: Story = {
  render: function Finding(args) {
    const [isFinding, setIsFinding] = useState(false);
    const handleTurnOn = () => {
      args.onTurnOn();
      setIsFinding(true);
    };
    return <StartFromAsk {...args} isFinding={isFinding} onTurnOn={handleTurnOn} />;
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Turn on location' }));
    const finding = canvas.getByRole('button', { name: 'Finding you…' });
    await expect(finding).toHaveFocus();
    await expect(finding).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(finding);
    await expect(args.onTurnOn).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Pick a start instead' }));
    await expect(args.onPickStart).toHaveBeenCalledOnce();
  },
};
