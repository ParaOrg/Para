import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { useMapCredits } from '@/features/routes/map/use-map-credits';

import { MapSourcesWindow } from './map-sources-window';

const CREDITS = {
  state: 'open',
  openings: 1,
  isSheetMissing: false,
  buttonRef: { current: null },
  open: fn(),
  close: fn(),
  handleGone: fn(),
  handleSheetMissing: fn(),
  cancel: fn(),
} as const;

/** The window over the button that opens it, at the map's bottom left as the studio has it. */
const meta = {
  title: 'Features/Studio/MapSourcesWindow',
  component: MapSourcesWindow,
  parameters: { layout: 'fullscreen' },
  args: { credits: CREDITS },
  render: function Render() {
    const mapRef = useRef<HTMLDivElement>(null);
    const credits = useMapCredits(mapRef);
    return (
      <div ref={mapRef} className="relative h-160 bg-para-surface-pressed">
        <button
          ref={credits.buttonRef}
          type="button"
          onClick={credits.open}
          className="absolute bottom-4 left-4 bg-para-surface-default p-2"
        >
          Sources
        </button>
        {credits.state === 'open' && <MapSourcesWindow credits={credits} />}
      </div>
    );
  },
} satisfies Meta<typeof MapSourcesWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 63:1494: over its button, a link each. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Sources' }));
    const dialog = await canvas.findByRole('dialog', { name: 'Map data sources' });
    await expect(
      within(dialog).getByRole('link', { name: /OpenStreetMap contributors/ }),
    ).toHaveAttribute('target', '_blank');
  },
};

/** ✕ closes it, and the focus goes back to its button. */
export const Closed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Sources' }));
    const dialog = await canvas.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await expect(canvas.queryByRole('dialog')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Sources' })).toHaveFocus();
  },
};

/** On a phone: a sheet at the screen's foot. */
export const Phone: Story = {
  ...Open,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
