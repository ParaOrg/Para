import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { expect, within } from 'storybook/test';

import { MapFailureActions } from '@/features/routes/map/map-failure-actions';
import type { MapLoadState } from '@/features/routes/map/map-load-state';
import { MAP_LOADER_ACTIONS, showLoadState } from '@/features/routes/map/page-loader';

import { makeStudioMapLoader } from './make-studio-map-loader';

interface LoaderPreviewProps {
  state: Extract<MapLoadState, 'loading' | 'slow' | 'failed' | 'offline'>;
}

/** The loader with its state marked and Try again put in, as MapView does. */
function LoaderPreview({ state }: LoaderPreviewProps) {
  const [loader] = useState(makeStudioMapLoader);
  useLayoutEffect(() => showLoadState(loader, state), [loader, state]);
  const actions = loader.querySelector<HTMLElement>(MAP_LOADER_ACTIONS);
  return (
    <div className="relative h-120 bg-para-surface-sunken">
      <div
        ref={(host) => {
          host?.replaceChildren(loader);
        }}
      />
      {actions &&
        (state === 'failed' || state === 'offline') &&
        createPortal(<MapFailureActions />, actions)}
    </div>
  );
}

const meta = {
  title: 'Features/Studio/MapLoader',
  component: LoaderPreview,
  parameters: { layout: 'fullscreen' },
  args: { state: 'loading' },
} satisfies Meta<typeof LoaderPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Loading the map…')).toBeVisible();
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};

/** 8 seconds with nothing drawn. */
export const Slow: Story = {
  args: { state: 'slow' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(
      'Still loading, your connection seems slow',
    );
  },
};

/** 30 seconds with nothing drawn, or the design itself failed. */
export const Failed: Story = {
  args: { state: 'failed' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'The map couldn’t load' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(canvas.queryByRole('status')).toBeNull();
  },
};

export const Offline: Story = {
  args: { state: 'offline' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
    await expect(canvas.queryByRole('heading', { name: 'The map couldn’t load' })).toBeNull();
  },
};
