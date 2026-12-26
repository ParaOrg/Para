import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { MINUTE, STORY_CUT, STORY_JEEP } from './contributor-story-data';
import { STORY_CUT_DETAIL, STORY_JEEP_DETAIL, storyOpened } from './contributor-story-detail';
import { RecordingStrip } from './recording-strip';
import { usePointedPlace } from './use-pointed-place';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

interface StripStoryProps {
  contribution: Contribution;
  detail: ContributionDetail;
  isInPanel: boolean;
}

/** The strip with its own pointing, as the opened recording gives it. */
function StripStory({ contribution, detail, isInPanel }: StripStoryProps) {
  const recording = storyOpened(contribution, detail);
  const place = usePointedPlace(recording.way);
  return (
    <div className="bg-para-surface-raised px-5 py-4">
      <RecordingStrip {...{ contribution, detail, recording, place, isInPanel }} />
    </div>
  );
}

const meta = {
  title: 'Features/Studio/RecordingStrip',
  component: StripStory,
  parameters: { layout: 'fullscreen' },
  args: { contribution: STORY_JEEP, detail: STORY_JEEP_DETAIL, isInPanel: false },
} satisfies Meta<typeof StripStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Walked, ridden, three stops flagged and three hintos, by time: a press on one opens its card. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const strip = within(canvas.getByRole('region', { name: 'From start to end' }));
    await expect(strip.getByText('8:04 to 9:16 AM · 3 flagged stops, 3 hintos')).toBeVisible();
    await expect(strip.getByText('Lakad 14 min', { selector: 'li' })).toBeInTheDocument();
    await expect(strip.getAllByRole('button')).toHaveLength(8);
    const stop = strip.getByRole('button', {
      name: /^Near Philcoa, 8:41 AM · “Many get off here”/,
    });
    await userEvent.click(stop);
    await expect(stop).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByTestId('strip-lit')).toBeInTheDocument();
  },
};

/** The keyboard lights a place as it comes to it, and opens its card at Enter alone. */
export const ByKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [start, stop] = canvas.getAllByRole('button');
    await userEvent.tab();
    await expect(start).toHaveFocus();
    await expect(canvas.getByTestId('strip-lit')).toBeInTheDocument();
    await userEvent.tab();
    await expect(stop).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Enter}');
    await expect(stop).toHaveAttribute('aria-expanded', 'true');
  },
};

/** A mouse only resting on a place opens its card too. */
export const ByMouse: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hinto = canvas.getByRole('button', { name: /^Hinto, 4 min/ });
    await userEvent.hover(hinto);
    await waitFor(() => expect(hinto).toHaveAttribute('aria-expanded', 'true'));
  },
};

/** The phone lost its place for five minutes: that stretch is dotted, and says so. */
export const LostSignal: Story = {
  args: {
    contribution: { ...STORY_JEEP, lostSeconds: 300 },
    detail: {
      ...STORY_JEEP_DETAIL,
      trail: STORY_JEEP_DETAIL.trail.flatMap((point) =>
        point.time === STORY_JEEP.startedAt + 54 * MINUTE
          ? [point, { ...point, time: point.time + 5 * MINUTE }]
          : [point],
      ),
    },
  },
  play: async ({ canvasElement }) => {
    const said = within(canvasElement).getByText('No signal 5 min', { selector: 'li' });
    await expect(said).toBeInTheDocument();
  },
};

/** Two rides with a walk to change, exactly as long as Para takes. */
export const TwoRides: Story = {
  args: { contribution: STORY_CUT, detail: STORY_CUT_DETAIL },
};

/** On a phone, in the panel: the names that would cover another step back. */
export const Narrow: Story = {
  args: { isInPanel: true },
  decorators: [
    (Story) => (
      <div className="w-97.5">
        <Story />
      </div>
    ),
  ],
};
