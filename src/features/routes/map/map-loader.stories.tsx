import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { expect, waitFor, within } from 'storybook/test';

import { cn } from '@/shared/utils/cn';

import { makeMapLoader } from './make-map-loader';
import { MapFailureActions } from './map-failure-actions';
import { MapFailureDiagnostics } from './map-failure-diagnostics';
import type { MapLoadState } from './map-load-state';
import { MAP_LOADER_ACTIONS, showLoadState } from './page-loader';

/** The states the loader itself shows; once drawn it is gone. */
type ShownState = Extract<MapLoadState, 'loading' | 'slow' | 'failed' | 'offline'>;

interface MapLoaderPreviewProps {
  /** As MapView marks it; unset, the page's own before the app has taken it over. */
  state?: ShownState;
  /** No motion: what prefers-reduced-motion shows, the first cut of the jeepney, still. */
  isStill?: boolean;
  /** The studio's diagnostics under Try again. */
  details?: ReactNode;
}

/**
 * The loader as a page has it (makeMapLoader, the same markup index.html draws), over a phone's
 * map, with its state marked and Try again put in as MapView does.
 */
function MapLoaderPreview({ state, isStill = false, details }: MapLoaderPreviewProps) {
  const [loader] = useState(makeMapLoader);
  // Syncs the loader, a page's element outside React, with the story's state.
  useEffect(() => {
    if (state) showLoadState(loader, state);
  }, [loader, state]);
  const actions = loader.querySelector<HTMLElement>(MAP_LOADER_ACTIONS);
  const isFailure = state === 'failed' || state === 'offline';
  return (
    <>
      <div
        ref={(host) => {
          host?.replaceChildren(loader);
        }}
        className={cn(
          'relative h-180 w-97.5 overflow-clip bg-surface-secondary',
          // Important: the loader's own stylesheet is unlayered, and beats a utility's layer otherwise.
          isStill &&
            '[&_.map-loader-jeepney]:animate-none! [&_.map-loader-jeepney_*]:animate-none!',
        )}
      />
      {actions && isFailure && createPortal(<MapFailureActions details={details} />, actions)}
    </>
  );
}

const meta = {
  title: 'Features/Routes/MapLoader',
  component: MapLoaderPreview,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof MapLoaderPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The page's own, from its first paint: the map's gray, the words, the jeepney after 0.5 s. */
export const BeforeTheApp: Story = {
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status');
    await expect(status).toHaveTextContent('Loading the map…');
  },
};

/** Taken over by MapView: the same words, the page's controls free to show over it. */
export const Loading: Story = {
  args: { state: 'loading' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Loading the map…')).toBeVisible();
  },
};

/** 8 s with nothing drawn: the line says the connection seems slow; the jeepney keeps driving. */
export const Slow: Story = {
  args: { state: 'slow' },
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status');
    await expect(status).toHaveTextContent('Still loading — your connection seems slow');
  },
};

/** Nothing could load: the jeepney stopped and faded, what happened, what to do, Try again. */
export const Failed: Story = {
  args: { state: 'failed' },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement);
    await expect(box.getByRole('heading', { name: 'The map couldn’t load' })).toBeVisible();
    await expect(box.getByText('Check your connection, then try again.')).toBeVisible();
    await expect(box.queryByText('Loading the map…')).not.toBeVisible();
    await waitFor(() => expect(box.getByRole('button', { name: 'Try again' })).toHaveFocus());
  },
};

/** Offline with nothing kept: the offline words in the error's place. */
export const Offline: Story = {
  args: { state: 'offline' },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement);
    await expect(box.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
    await expect(box.queryByRole('heading', { name: 'The map couldn’t load' })).toBeNull();
    await waitFor(() => expect(box.getByRole('button', { name: 'Try again' })).toHaveFocus());
  },
};

/** The studio's: an editor's diagnostics under Try again. */
export const FailedInTheStudio: Story = {
  args: {
    state: 'failed',
    details: (
      <MapFailureDiagnostics
        message="The map did not finish loading within 30s."
        diagnosis={{ webgl: 'webgl2', renderer: null, styleFetch: 'HTTP 503 after 80ms' }}
        dom="container 393×852px, canvas 786×1704 (css 393×852)"
        trace={['styledataloading@4ms']}
        styleUrl="https://tiles.openfreemap.org/styles/positron"
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('HTTP 503 after 80ms')).toBeVisible();
  },
};

/** Reduced motion: the jeepney's first cut, still, with no turning wheels and no boil. */
export const ReducedMotion: Story = {
  args: { state: 'loading', isStill: true },
};
