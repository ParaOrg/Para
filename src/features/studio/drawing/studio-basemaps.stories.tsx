import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MapStyle } from '@/features/routes/map/map-style';

import { STUDIO_BASEMAP_THUMBNAILS } from './studio-basemap-thumbnails';
import { STUDIO_BASEMAPS } from './studio-basemaps';

const [WARM] = STUDIO_BASEMAPS;

const meta = {
  title: 'Features/Studio/StudioBasemaps',
  component: MapStyle,
  // Over a map-coloured box, as it floats over the map.
  decorators: [
    (Story) => (
      <div className="inline-block bg-para-surface-pressed p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    basemaps: STUDIO_BASEMAPS,
    selectedId: WARM.id,
    thumbnails: STUDIO_BASEMAP_THUMBNAILS,
    onSelect: fn(),
    areLabelsShown: true,
    onLabelsToggle: fn(),
    onClose: fn(),
    onClosed: fn(),
  },
} satisfies Meta<typeof MapStyle>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The studio's Map Style card: its six designs with their pictures, Warm first and picked. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByRole('button', { name: 'Warm' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(card.getByRole('button', { name: 'Monochrome' }));
    await expect(args.onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'positron', label: 'Monochrome' }),
    );
  },
};
