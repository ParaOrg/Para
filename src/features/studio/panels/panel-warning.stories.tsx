import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { unclearWords } from './bound-words';
import { DirectionList } from './direction-list';
import { PanelWarning } from './panel-warning';
import { fitsItsWidth, SAMPLE_LONG } from './sample-directions';

/** What looks wrong in a hotspot's sidebar, said with an icon and in words; it never blocks a save. */
const meta = {
  title: 'Features/Studio/PanelWarning',
  component: PanelWarning,
  decorators: [
    (Story) => (
      <div className="w-full max-w-96 bg-para-surface-default p-4 font-sn-pro">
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

/** A longer one wraps, its icon staying by its first line, over the directions it is about. */
export const Long: Story = {
  args: {
    text: unclearWords(SAMPLE_LONG.length),
    children: <DirectionList directions={SAMPLE_LONG} className="mt-2" />,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvas.getByText(args.text);
    const icon = canvasElement.querySelector('svg');
    await expect(canvas.getAllByRole('listitem')).toHaveLength(SAMPLE_LONG.length);
    await expect(icon?.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      text.getBoundingClientRect().top + 20,
    );
    await expect(fitsItsWidth(canvasElement)).toBe(true);
  },
};
