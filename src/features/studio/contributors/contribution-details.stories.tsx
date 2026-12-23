import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { ContributionDetails } from './contribution-details';
import {
  STORY_CONTRIBUTIONS,
  STORY_DETAIL,
  STORY_DETAIL_MARKED,
  STORY_DETAIL_WALKED,
  STORY_WITHDRAWN,
} from './contributor-story-data';

const [named, bare] = STORY_CONTRIBUTIONS;
if (!named || !bare) throw new Error('The stories need two uploads.');

const meta = {
  title: 'Features/Studio/ContributionDetails',
  component: ContributionDetails,
  args: {
    contribution: named,
    detail: STORY_DETAIL,
    isDetailLoading: false,
    detailError: null,
    isAvailable: true,
    onClose: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-96 bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContributionDetails>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The trail is still being read. */
export const ReadingTrail: Story = { args: { detail: undefined, isDetailLoading: true } };

export const TrailFailed: Story = {
  args: { detail: undefined, isDetailLoading: false, detailError: 'Failed to fetch' },
};

/** Nothing said about the ride: the fields say so. */
export const NothingSaid: Story = { args: { contribution: bare } };

/** Its contributor withdrew their consent: when, and that nothing new can be drawn from it. */
export const Withdrawn: Story = {
  args: { contribution: STORY_WITHDRAWN, detail: undefined, isAvailable: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/This upload is no longer available/)).toBeVisible();
    await expect(canvas.getByText('Consent withdrawn')).toBeVisible();
  },
};

/** Two marks: the text lists their times for screen readers, and the map shows two pins. */
export const Marked: Story = {
  args: { detail: STORY_DETAIL_MARKED },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        /2 marks\. Marked at 08:14 \(“Tapat ng 7-Eleven, may waiting shed”\), 08:31\./,
      ),
    ).toBeVisible();
  },
};

/** Walking and riding: the text gives each one's distance, as the map dashes the walking. */
export const Walked: Story = {
  args: { detail: STORY_DETAIL_WALKED },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/1 ride and 2 walks/)).toBeVisible();
  },
};
