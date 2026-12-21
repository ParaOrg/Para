import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { OpenInMapsLink } from './open-in-maps-link';

/** Sample ends: a start in Cubao and the hintuan where the jeep is boarded, as frame 11's sample. */
const START: [number, number] = [121.0537, 14.6197];
const BOARD_AT: [number, number] = [121.0552, 14.6181];

/** "Open in your maps app" in its row of the trip card (frame 11): 361 across, on the card's white. */
const meta = {
  title: 'Features/Routes/OpenInMapsLink',
  component: OpenInMapsLink,
  args: { from: START, to: BOARD_AT, toName: 'Aurora Blvd – Cubao', platform: 'desktop' },
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-bg-surface px-4 py-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof OpenInMapsLink>;

export default meta;
type Story = StoryObj<typeof meta>;

const linkIn = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('link', { name: 'Open in your maps app' });

/** A computer: openstreetmap.org's walking directions, in a tab of their own. */
export const Computer: Story = {
  play: async ({ canvasElement }) => {
    const link = linkIn(canvasElement);
    await expect(link.getAttribute('href')).toMatch(
      /^https:\/\/www\.openstreetmap\.org\/directions/,
    );
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  },
};

/** Android: a `geo:` link to the hintuan, which the phone's own maps app routes to. */
export const Android: Story = {
  args: { platform: 'android' },
  play: async ({ canvasElement }) => {
    const link = linkIn(canvasElement);
    await expect(link.getAttribute('href')).toMatch(/^geo:14\.618100,121\.055200\?q=/);
    await expect(link).not.toHaveAttribute('target');
  },
};

/** An iPhone: Apple Maps' walking directions, both ends given. */
export const IPhone: Story = {
  args: { platform: 'ios' },
  play: async ({ canvasElement }) => {
    const link = linkIn(canvasElement);
    await expect(link.getAttribute('href')).toMatch(/^maps:\/\/\?saddr=.*&dirflg=w$/);
  },
};

/**
 * A long name with brackets, on Android: it is the `geo:` link's label, its brackets encoded so
 * the label is not cut short. The button's words stay the same.
 */
export const LongNameWithBrackets: Story = {
  args: {
    platform: 'android',
    toName: 'Aurora Boulevard corner EDSA, in front of the Araneta City Bus Port (Cubao)',
  },
  play: async ({ canvasElement }) => {
    const href = linkIn(canvasElement).getAttribute('href') ?? '';
    await expect(href).toMatch(/\(Aurora%20Boulevard%20.*%28Cubao%29\)$/);
  },
};
