import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ConsentCard } from './consent-card';
import { CONSENT_CARDS, ridesWaitingWords } from './consent-words';

const meta = {
  title: 'Features/Contribute/ConsentCard',
  component: ConsentCard,
  args: { name: 'not-now', waitingCount: 0, mapHref: '/', onReadAgain: fn() },
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ConsentCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** After "Not now", with the way back to the text first. */
export const NotNow: Story = {
  play: async ({ canvasElement, args }) => {
    const back = CONSENT_CARDS['not-now'].back;
    await userEvent.click(within(canvasElement).getByRole('button', { name: back }));
    await expect(args.onReadAgain).toHaveBeenCalled();
  },
};

/** After "I'm under 18", with the map first. */
export const Under18: Story = { args: { name: 'under-18' } };

/** After a withdrawal (Figma 5425:3868): the way back to the text, and nothing else. */
export const Withdrawn: Story = {
  args: { name: 'withdrawn' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('link')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: CONSENT_CARDS.withdrawn.back }));
    await expect(args.onReadAgain).toHaveBeenCalled();
  },
};

/** A ride on the phone waits for the answer, and the card says it is safe. */
export const OneRideWaiting: Story = {
  args: { waitingCount: 1 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(ridesWaitingWords(1))).toBeVisible();
  },
};

export const SeveralRidesWaiting: Story = { args: { name: 'under-18', waitingCount: 3 } };

/** Where the map is not on show (the Android app): nothing leads there. */
export const NoMap: Story = { args: { mapHref: null } };
