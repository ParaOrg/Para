import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ResultsSheetHead } from './results-sheet-head';

/** The top of a picked route's cards on a phone (Figma frame 7, 5385:2707). */
const meta = {
  title: 'App/PublicMap/ResultsSheetHead',
  component: ResultsSheetHead,
  args: { title: 'Cubao – Divisoria', onBack: fn() },
  decorators: [
    (Story) => (
      <div className="@container w-98.25 pt-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ResultsSheetHead>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "‹ Results" goes back to the list; the route's name on the right. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Back to Results' }));
    await expect(args.onBack).toHaveBeenCalled();
  },
};

/** A long name is cut short; "‹ Results" stays whole. */
export const LongName: Story = {
  args: { title: 'Parañaque Integrated Terminal Exchange – San Jose del Monte via Commonwealth' },
};

/** Docked under the wide map's field: the row alone, no grabber. */
export const Wide: Story = {
  decorators: [
    (Story) => (
      <div className="@container w-280">
        <div className="w-96">
          <Story />
        </div>
      </div>
    ),
  ],
};
