import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { PromptCard } from './prompt-card';

const meta = {
  title: 'Features/Contribute/PromptCard',
  component: PromptCard,
  args: {
    kind: 'sakay',
    title: 'Switch to Sakay?',
    body: 'You’re moving faster than walking.',
    stay: { label: 'Stay on Lakad', onPick: fn() },
    go: { label: 'Switch to Sakay', onPick: fn() },
  },
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PromptCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Moving as a vehicle does while on Lakad (2a, 5448:8315). */
export const Sakay: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole('group', { name: 'Switch to Sakay?' });
    // It fades in.
    await waitFor(() => expect(card).toBeVisible());
    await userEvent.click(canvas.getByRole('button', { name: 'Stay on Lakad' }));
    await expect(args.stay.onPick).toHaveBeenCalledOnce();
    await expect(args.go.onPick).not.toHaveBeenCalled();
  },
};

/** Half an hour is left of the longest a recording may be (2b, 5448:8445). */
export const Limit: Story = {
  args: {
    kind: 'limit',
    title: '30 minutes left',
    body: 'One recording can be 6 hours long. At 6 hours it stops and goes to Save.',
    stay: { label: 'Keep going', onPick: fn() },
    go: { label: 'Finish now', onPick: fn() },
  },
};
