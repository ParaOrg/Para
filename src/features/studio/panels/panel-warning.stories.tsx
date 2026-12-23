import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { PanelWarning } from './panel-warning';
import { PANEL } from './sheet';

/** What looks wrong in a hotspot's sidebar, said with an icon and in words; it never blocks a save. */
const meta = {
  title: 'Features/Studio/PanelWarning',
  component: PanelWarning,
  decorators: [
    (Story) => (
      <div className={PANEL}>
        <Story />
      </div>
    ),
  ],
  args: { text: 'No saved route goes Eastbound past this box.' },
} satisfies Meta<typeof PanelWarning>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One line. */
export const Short: Story = {
  play: async ({ args, canvasElement }) => {
    await expect(within(canvasElement).getByText(args.text)).toBeVisible();
  },
};

/** A longer one wraps, its icon staying by its first line. */
export const Long: Story = {
  args: {
    text: 'Kept: Jeepney · Lagro to Philcoa. The road runs across this bound, so the way is unclear.',
  },
};
