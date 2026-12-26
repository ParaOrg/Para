import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { CarouselStationField } from './carousel-station-field';

/** Whether a hintuan is an EDSA Carousel station, at the foot of its details (HotspotPanel). */
const meta = {
  title: 'Features/Studio/CarouselStationField',
  component: CarouselStationField,
  args: { line: null, onChange: fn() },
} satisfies Meta<typeof CarouselStationField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A plain hintuan: ticked, only the Carousel's routes of the lines pass under it (servedBy). */
export const PlainHintuan: Story = {
  play: async ({ args, canvas }) => {
    const box = canvas.getByRole('checkbox', { name: 'EDSA Carousel station' });
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(args.onChange).toHaveBeenCalledWith('EDSA-C');
  },
};

/** A Carousel station: unticking it makes it a plain hintuan again. */
export const CarouselStation: Story = {
  args: { line: 'EDSA-C' },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('Only the Carousel stops here.')).toBeVisible();
    await userEvent.click(canvas.getByRole('checkbox', { name: 'EDSA Carousel station' }));
    await expect(args.onChange).toHaveBeenCalledWith(null);
  },
};

/** A train's station: its line came with its import, so there is no choice. */
export const TrainStation: Story = {
  args: { line: 'MRT-3' },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('checkbox')).toBeNull();
  },
};
