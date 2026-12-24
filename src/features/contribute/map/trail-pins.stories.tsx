import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef } from 'react';
import { expect, waitFor } from 'storybook/test';

import { endImage, startImage } from './trail-end-image';
import { flagImage } from './trail-flag-image';
import { LABEL_FONT, labelImage } from './trail-label-image';

interface TrailPinsProps {
  /** The place on the label beside the flagged stop. */
  place: string;
}

/** The marks a recording's trail stands on the map, side by side, as the map is given them. */
function TrailPins({ place }: TrailPinsProps) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let isGone = false;
    void document.fonts.load(LABEL_FONT).then(() => {
      if (isGone) return;
      const images = [startImage(), flagImage(), labelImage(place), endImage()];
      const canvases = images.flatMap((image) => {
        if (!image) return [];
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        // The images are drawn at twice their size.
        canvas.style.width = `${image.width / 2}px`;
        canvas.getContext('2d')?.putImageData(image, 0, 0);
        return [canvas];
      });
      host.current?.replaceChildren(...canvases);
    });
    return () => {
      isGone = true;
    };
  }, [place]);
  return <div ref={host} className="flex items-center bg-surface-secondary p-4" />;
}

const meta = {
  title: 'Features/Contribute/TrailPins',
  component: TrailPins,
  args: { place: 'Near Anonas' },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('canvas')).toHaveLength(4));
  },
} satisfies Meta<typeof TrailPins>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Start, a flagged stop with the place it is at, and End (5448:8667). */
export const Default: Story = {};

export const LongPlace: Story = { args: { place: 'Near Araneta Center - Cubao Station' } };
