import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { StreetLine } from './street-line';

const from: LngLat = [121.043326, 14.742006];
const to: LngLat = [121.04184, 14.742003];
const along = (name: string, metres: number): Segment => ({
  snap: 'snapped',
  coordinates: [from, to],
  streets: [{ name, metres }],
});
const straight: Segment = { snap: 'freehand', coordinates: [from, to] };

const meta = {
  title: 'Features/Studio/StreetLine',
  component: StreetLine,
  decorators: [
    (Story) => (
      <div className="w-96 bg-para-surface-raised p-5 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: { segments: [along('Sinai Street', 160), along('Assyria Street', 55)] },
} satisfies Meta<typeof StreetLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('save-streets')).toHaveTextContent(
      'via Sinai Street → Assyria Street',
    );
  },
};

/** Two straight stretches: the list says so rather than running across them. */
export const WithStraightStretches: Story = {
  args: { segments: [along('Sinai Street', 160), straight, straight] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent('via Sinai Street · and 2 straight stretches');
  },
};

/** No names recorded: nothing at all. */
export const NoNames: Story = {
  args: { segments: [straight] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('p')).toBeNull();
  },
};
