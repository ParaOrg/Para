import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MapSwitch } from './map-switch';
import type { SwitchOption } from './studio-map';

const meta = {
  title: 'Features/Studio/MapSwitch',
  component: MapSwitch,
  // The switch stands in the middle of the white Studio bar (StudioTopBar).
  decorators: [
    (Story) => (
      <div className="flex h-40 justify-center bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { value: 'playground', onChange: fn() },
} satisfies Meta<typeof MapSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Playground, where editors work: the owner's Active pill, pale purple with its words in
 * Brand/surface and semibold, and no check; the other three left plain and regular, each with its
 * own mark.
 */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'Playground' })).toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Public' })).not.toBeChecked();
    const look = (name: string) =>
      getComputedStyle(canvas.getByRole('radio', { name }).closest('label') ?? canvasElement);
    await expect(look('Playground').backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    await expect(look('Public').backgroundColor).toBe('rgba(0, 0, 0, 0)');
    // Not by colour alone: the current one's words are semibold, the others regular.
    await expect(look('Playground').fontWeight).toBe('600');
    await expect(look('Public').fontWeight).toBe('400');
    // One mark each, the current one too: no check beside it.
    for (const label of canvasElement.querySelectorAll('label')) {
      await expect(label.querySelectorAll('svg')).toHaveLength(1);
    }
  },
};

/** Tab reaches the switch on the current map; an arrow key moves to the next. */
export const WithFocus: Story = {
  args: { value: 'contributors' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Contributors' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(args.onChange).toHaveBeenCalledWith('playground');
  },
};

export const Contributors: Story = {
  args: { value: 'contributors' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('radio', { name: 'Contributors' })).toBeChecked();
  },
};

export const Public: Story = {
  args: { value: 'public' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('radio', { name: 'Public' })).toBeChecked();
  },
};

/** A tap on another map asks for it; the page owns which map is current. */
export const Choosing: Story = {
  render: function Render(args) {
    const [value, setValue] = useState<SwitchOption>(args.value);
    return <MapSwitch value={value} onChange={setValue} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: 'Public' }));
    await expect(canvas.getByRole('radio', { name: 'Public' })).toBeChecked();
  },
};

/** The OSM routes page open: its option checked, one choice of four in the one group. */
export const OsmRoutes: Story = {
  args: { value: 'osm-routes' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'OSM routes' })).toBeChecked();
    await expect(within(canvas.getByRole('radiogroup')).getAllByRole('radio')).toHaveLength(4);
  },
};

/** On the page, an arrow key moves back to a map, as it moves between the maps. */
export const OsmRoutesArrowLeft: Story = {
  args: { value: 'osm-routes' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'OSM routes' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(args.onChange).toHaveBeenCalledWith('public');
  },
};

/** On a map, choosing OSM routes only says so: the page that shows the switch opens it. */
export const ChoosingOsmRoutes: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('radio', { name: 'OSM routes' }));
    await expect(args.onChange).toHaveBeenCalledWith('osm-routes');
  },
};
