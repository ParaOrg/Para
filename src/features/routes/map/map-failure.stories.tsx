import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { MapFailure } from './map-failure';

const meta = {
  title: 'Features/Routes/MapFailure',
  component: MapFailure,
  // Over a phone-sized map, where MapView draws it.
  decorators: [
    (Story) => (
      <div className="relative h-180 w-97.5 overflow-clip bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof MapFailure>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The contributor page's: its map has no loader, so this one line says the map did not come. */
export const ContributorPage: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('The map failed to load.')).toBeVisible();
  },
};
