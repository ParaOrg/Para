import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SettingsWindow } from './settings-window';

/** The open dialog, to query inside: found, not got, as it opens in an effect. */
async function openDialog(canvasElement: HTMLElement) {
  return within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
}

/** A map with nothing on it and nowhere on the page, for the settings that change one. */
function useBlankMap(): MapLibreMap | null {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    const blank = new MapLibreMap({
      container: document.createElement('div'),
      style: { version: 8, sources: {}, layers: [] },
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the map is outside React, and exists only once made
    setMap(blank);
    return () => blank.remove();
  }, []);
  return map;
}

const meta = {
  title: 'Features/Studio/SettingsWindow',
  component: SettingsWindow,
  decorators: [
    (Story) => (
      <div className="h-200 bg-para-surface-pressed">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  render: function Render(args) {
    return <SettingsWindow {...args} map={useBlankMap()} />;
  },
  args: {
    email: 'ana.reyes@example.com',
    map: null,
    onChangePassword: fn(),
    onOpenSources: fn(),
    signOutEverywhere: fn(() => Promise.resolve(true)),
    onClose: fn(),
  },
} satisfies Meta<typeof SettingsWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma 82:1193: the four groups, and where the choices are kept. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByText('Map and drawing settings stay on this device.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Change' }));
    await expect(args.onChangePassword).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Map data sources' }));
    await expect(args.onOpenSources).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** The map still on its way: its look can't be changed yet, the rest can. */
export const MapStillLoading: Story = {
  render: (args) => <SettingsWindow {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await expect(canvas.getByRole('combobox', { name: 'Map design' })).toBeDisabled();
    await expect(canvas.getByRole('combobox', { name: 'Vehicle for new routes' })).toBeEnabled();
  },
};

/** A choice is kept as it is made, and the foot says so. */
export const Saved: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: 'Straight line' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Saved on this device');
    await userEvent.click(canvas.getByRole('radio', { name: 'Follow streets' }));
    await expect(canvas.getByRole('radio', { name: 'Follow streets' })).toBeChecked();
  },
};

/** Keyboard shortcuts take the window over; the way back gives the focus back to their row. */
export const Shortcuts: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await openDialog(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Keyboard shortcuts' }));
    await expect(canvas.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible();
    const back = canvas.getByRole('button', { name: 'Back to Settings' });
    await waitFor(() => expect(back).toHaveFocus());
    await userEvent.click(back);
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveFocus(),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Keyboard shortcuts' }));
  },
};

/** At phone width: a sheet, without the shortcuts a phone has no keys for. */
export const Phone: Story = {
  args: { email: 'maria.clara.delos.santos-ibarra.transport.planning@quezoncity.example.gov.ph' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
