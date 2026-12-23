import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SPECIAL_SHADOW_LAYER } from '@/design-system/primitives/icon-button-look';

import { BASEMAPS } from './basemap';
import { BASEMAP_THUMBNAILS } from './basemap-thumbnails';
import { MapViewPill } from './map-view-pill';
import { VIEW_MODE_KEY } from './view-mode';

const meta = {
  title: 'Features/Routes/MapViewPill',
  component: MapViewPill,
  args: {
    map: null,
    isMapLoaded: true,
    basemaps: BASEMAPS,
    thumbnails: BASEMAP_THUMBNAILS,
    labelsPlace: 'map',
  },
  decorators: [
    (Story) => {
      // A first visit: 2D.
      localStorage.removeItem(VIEW_MODE_KEY);
      return (
        <div className="flex h-[32rem] justify-end bg-bg-surface-secondary p-4">
          <Story />
        </div>
      );
    },
  ],
} satisfies Meta<typeof MapViewPill>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The public map's top right (4885:44810): layers over "3D", one 48 × 96 pill. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const design = canvas.getByRole('button', { name: 'Map design' });
    const view = canvas.getByRole('button', { name: 'Switch to 3D view' });
    const [a, b] = [design.getBoundingClientRect(), view.getBoundingClientRect()];
    await expect([a.width, a.height, b.width, b.height]).toEqual([48, 48, 48, 48]);
    await expect(b.top - a.bottom).toBe(0);
  },
};

/** A tap on "3D" offers 2D next, and the device keeps it. */
export const Toggled: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Switch to 3D view' }));
    await expect(canvas.getByRole('button', { name: 'Switch to 2D view' })).toBeVisible();
    await expect(localStorage.getItem(VIEW_MODE_KEY)).toBe('3d');
  },
};

/** The map still loading: the design button waits, the view button does not. */
export const MapLoading: Story = {
  args: { isMapLoaded: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Map design' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Switch to 3D view' })).toBeEnabled();
  },
};

/** In the top right, the Map Style card opens down from the pill. */
export const CardOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Map design' }));
    const card = await waitFor(() => canvas.getByRole('dialog'));
    const pill = canvas.getByRole('button', { name: 'Map design' }).getBoundingClientRect();
    await expect(card.getBoundingClientRect().top).toBeGreaterThan(pill.bottom);
  },
};

/**
 * With the map's credits handed to it, as the public map does: the card's last row closes the card
 * and opens them, the focus on the layers button, where it comes back to when they close.
 */
export const MapDataSources: Story = {
  args: { credits: { onOpen: fn(), buttonRef: { current: null }, onCardMissing: fn() } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Map design' }));
    const row = await waitFor(() => canvas.getByRole('button', { name: 'Map data sources' }));
    await userEvent.click(row);
    await expect(args.credits?.onOpen).toHaveBeenCalledOnce();
    await expect(args.credits?.onCardMissing).not.toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Map design' })).toHaveFocus();
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
  },
};

/** The class of the shadow layer drawn over what one of the pill's buttons holds. */
const layerClassOf = (button: HTMLElement): string | undefined =>
  button.querySelector(':scope > span.absolute')?.className;

/**
 * Both buttons carry the Special voice's hover and pressed shadows, the filter's own
 * (SPECIAL_SHADOW_LAYER). A story's pointer events set no CSS :hover, so the look itself under a
 * real mouse is where-test's.
 */
export const HoverLook: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ['Map design', 'Switch to 3D view']) {
      await expect(layerClassOf(canvas.getByRole('button', { name }))).toContain(
        SPECIAL_SHADOW_LAYER,
      );
    }
  },
};

/** While the map loads, the design button is disabled, which its hover waits on (group-enabled). */
export const MapLoadingNoHover: Story = {
  args: { isMapLoaded: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Map design' })).toBeDisabled();
  },
};
