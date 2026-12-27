import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ContributionList } from './contribution-list';
import {
  STORY_CONTRIBUTIONS,
  STORY_CUT,
  STORY_HIDDEN,
  STORY_JEEP,
  STORY_WITHDRAWN,
} from './contributor-story-data';

const meta = {
  title: 'Features/Studio/ContributionList',
  component: ContributionList,
  args: { contributions: STORY_CONTRIBUTIONS, areStatesSaid: false, onOpen: fn(), onPoint: fn() },
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-raised p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContributionList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Named recordings read by their two ends; one with nothing said reads by when it was made. */
export const Default: Story = {};

/** The keyboard points at a row as the mouse does, and leaves it when it moves on. */
export const PointedAt: Story = {
  play: async ({ canvasElement, args }) => {
    const first = within(canvasElement).getByRole('button', { name: /^Cubao to SM Fairview/ });
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await expect(args.onPoint).toHaveBeenLastCalledWith(STORY_JEEP.id);
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpen).toHaveBeenCalledWith(STORY_JEEP.id);
    await userEvent.tab({ shift: true });
    await expect(args.onPoint).toHaveBeenLastCalledWith(null);
  },
};

/** Under All: a withdrawn one waits for nothing, and one cut at six hours says so with its facts. */
export const EveryState: Story = {
  args: {
    contributions: [STORY_JEEP, STORY_CUT, STORY_HIDDEN, STORY_WITHDRAWN],
    areStatesSaid: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Withdrawn')).toBeVisible();
    await expect(canvas.getByText(/6h 00m · cut$/)).toBeVisible();
    await expect(canvas.getByText('Hidden')).toBeVisible();
    await expect(canvas.getAllByText('Waiting')).toHaveLength(2);
  },
};

export const LongNames: Story = {
  args: {
    contributions: STORY_CONTRIBUTIONS.map((c) => ({
      ...c,
      startName: 'Bagong Silang Kanan 5 Barangay Hall, beside the basketball court',
      endName: 'Quezon Memorial Circle, the jeepney stop under the footbridge',
    })),
  },
};
