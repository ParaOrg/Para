import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import { EntranceSign } from './entrance-sign';
import {
  ENTRANCE_SIGN_PIXEL_RATIO,
  entranceSignImageId,
  loadEntranceSignImage,
} from './entrance-sign-image';
import type { EntranceSignSize } from './entrance-sign-svg';
import type { Entrance } from '../model/entrance';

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
  args: { entrance: { line: 'LRT-1', way: 'Northbound' } },
} satisfies Meta<typeof EntranceSign>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every sign of Figma's set, in its order. Their widths are entrance-sign-test.mjs's to check. */
const ENTRANCES: readonly Entrance[] = [
  { line: 'LRT-1', way: 'Northbound' },
  { line: 'LRT-1', way: 'Southbound' },
  { line: 'LRT-1', way: 'Both' },
  { line: 'LRT-2', way: 'Eastbound' },
  { line: 'LRT-2', way: 'Westbound' },
  { line: 'LRT-2', way: 'Both' },
  { line: 'MRT-3', way: 'Northbound' },
  { line: 'MRT-3', way: 'Southbound' },
  { line: 'MRT-3', way: 'Both' },
  { line: 'PRFS', way: 'Both' },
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
      {ENTRANCES.map((entrance) => (
        <EntranceSign key={entrance.line + entrance.way} entrance={entrance} />
      ))}
    </>
  ),
  play: async ({ canvas }) => {
    const signs = canvas.getAllByRole<HTMLImageElement>('img');
    await expect(signs).toHaveLength(ENTRANCES.length);
    for (const sign of signs) {
      await waitFor(() => expect(sign.naturalWidth).toBeGreaterThan(0));
      await expect(sign.getBoundingClientRect().height).toBe(24);
      await expect(sign.getBoundingClientRect().width).toBeCloseTo(sign.naturalWidth, 0);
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
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  context?.drawImage(image, 0, 0);
  return [...(context?.getImageData(x, y, 1, 1).data ?? [])];
}

const MRT3_BOTH: Entrance = { line: 'MRT-3', way: 'Both' };

/** The map's pictures, each beside the component at the same size: they must look alike. */
export const MapPictures: Story = {
  render: () => (
    <>
      {SIZES.flatMap((size) => [
        <EntranceSign key={`sign-${size}`} entrance={MRT3_BOTH} size={size} />,
        <span key={`picture-${size}`} data-picture={size} />,
      ])}
    </>
  ),
  play: async ({ canvasElement }) => {
    for (const size of SIZES) {
      const image = await loadEntranceSignImage(MRT3_BOTH, size);
      image.alt = entranceSignImageId(MRT3_BOTH, size);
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
