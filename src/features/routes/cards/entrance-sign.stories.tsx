import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { EntranceSign, type EntranceSignSize } from './entrance-sign';
import {
  ENTRANCE_SIGN_PIXEL_RATIO,
  entranceSignImageId,
  loadEntranceSignImage,
} from './entrance-sign-image';
import type { EntranceLine, EntranceWay } from '../model/entrance';

const meta = {
  title: 'Features/Routes/EntranceSign',
  component: EntranceSign,
  decorators: [
    (Story) => (
      <div className="@container flex w-[393px] flex-wrap items-center gap-4 bg-bg-surface-secondary p-4">
        <Story />
      </div>
    ),
  ],
  args: { line: 'LRT-1', way: 'Northbound' },
} satisfies Meta<typeof EntranceSign>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every sign of Figma's set, in its order, with its width at 24 high. */
const SIGNS: readonly { line: EntranceLine; way: EntranceWay; width: number }[] = [
  { line: 'LRT-1', way: 'Northbound', width: 46 },
  { line: 'LRT-1', way: 'Southbound', width: 44 },
  { line: 'LRT-1', way: 'Both', width: 45 },
  { line: 'LRT-2', way: 'Eastbound', width: 44 },
  { line: 'LRT-2', way: 'Westbound', width: 49 },
  { line: 'LRT-2', way: 'Both', width: 45 },
  { line: 'MRT-3', way: 'Northbound', width: 48 },
  { line: 'MRT-3', way: 'Southbound', width: 46 },
  { line: 'MRT-3', way: 'Both', width: 47 },
  { line: 'PRFS', way: 'Both', width: 45 },
];
const SIZES: readonly EntranceSignSize[] = [20, 24, 28];

/** The usual size, named by its full words. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Northbound entrance' })).toBeVisible();
  },
};

/** All ten: the three lines each way and both, and the ferry's boat. */
export const EverySign: Story = {
  render: () => (
    <>
      {SIGNS.map(({ line, way }) => (
        <EntranceSign key={line + way} line={line} way={way} />
      ))}
    </>
  ),
  play: async ({ canvas }) => {
    const signs = canvas.getAllByRole<HTMLImageElement>('img');
    for (const [index, { width }] of SIGNS.entries()) {
      const sign = signs[index];
      await waitFor(() => expect(sign?.naturalWidth).toBe(width));
      await expect(sign?.getBoundingClientRect().height).toBe(24);
      await expect(sign?.getBoundingClientRect().width).toBeCloseTo(width, 0);
    }
  },
};

/** The map's three sizes. */
export const Sizes: Story = {
  render: (args) => (
    <>
      {SIZES.map((size) => (
        <EntranceSign key={size} {...args} size={size} />
      ))}
    </>
  ),
};

/** Beside words that already say it, the sign is a picture only. */
export const BesideItsWords: Story = {
  render: (args) => (
    <p className="flex items-center gap-2 font-sn-pro text-base-lower/6 text-text-primary">
      <EntranceSign {...args} isDecorative />
      Northbound entrance
    </p>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('img')).toBeNull();
  },
};

/** A pixel of a picture, as the map would read it. */
function pixelAt(image: HTMLImageElement, x: number, y: number): number[] {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  context?.drawImage(image, 0, 0);
  return [...(context?.getImageData(x, y, 1, 1).data ?? [])];
}

/** The map's pictures, each beside the component at the same size: they must look alike. */
export const MapPictures: Story = {
  render: () => (
    <>
      {SIZES.flatMap((size) => [
        <EntranceSign key={`sign-${size}`} line="MRT-3" way="Both" size={size} />,
        <span key={`picture-${size}`} data-picture={size} />,
      ])}
    </>
  ),
  play: async ({ canvasElement }) => {
    for (const size of SIZES) {
      const image = await loadEntranceSignImage('MRT-3', 'Both', size);
      image.alt = entranceSignImageId('MRT-3', 'Both', size);
      image.style.height = `${size}px`;
      canvasElement.querySelector(`[data-picture="${size}"]`)?.append(image);
      await expect(image.naturalHeight).toBe(size * ENTRANCE_SIGN_PIXEL_RATIO);
      // Clear at the corner, white on the rim, MRT-3's yellow inside.
      const middle = Math.round(image.naturalWidth / 2);
      await expect(pixelAt(image, 0, 0)[3]).toBe(0);
      await expect(pixelAt(image, middle, 0)).toEqual([255, 255, 255, 255]);
      await expect(pixelAt(image, middle, 6)).toEqual([237, 195, 25, 255]);
    }
  },
};
