import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { fitsItsWidth, SAMPLE_LONG, SAMPLE_SKIPPED } from './sample-directions';
import { SkippedDirections } from './skipped-directions';

/** The directions that skip a box of a bound, in the bound's section of the hotspot panel (BoxBoundField). */
const meta = {
  title: 'Features/Studio/SkippedDirections',
  component: SkippedDirections,
  decorators: [
    (Story) => (
      <div className="w-full max-w-96 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { directions: SAMPLE_SKIPPED },
} satisfies Meta<typeof SkippedDirections>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Three of them, each by its mode and its two ends, under how many there are. */
export const Three: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Skipped, going the other way · 3')).toBeVisible();
    await expect(canvas.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Jeep · Lagro to Philcoa',
      'Bus · SM Fairview to Cubao',
      'Jeep · Novaliches to Quiapo',
    ]);
  },
};

/** None skips it: nothing is shown. */
export const None: Story = {
  args: { directions: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('skipped-directions')).toBeNull();
  },
};

/** Names too long for one line wrap inside the box, and two alike read apart by their via. */
export const LongNames: Story = {
  args: { directions: SAMPLE_LONG },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText('Jeep · SM Fairview to Bagong Silang Kanan 5 via Quirino Highway'),
    ).toBeVisible();
    await expect(
      canvas.getByText('Jeep · SM Fairview to Bagong Silang Kanan 5 via Zabarte Road'),
    ).toBeVisible();
    await expect(fitsItsWidth(canvas.getByTestId('skipped-directions'))).toBe(true);
  },
};
